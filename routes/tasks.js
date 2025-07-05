const express = require('express');
const Task = require('../models/Task');
const User = require('../models/User');
const { generateShareToken, generateShareUrl, isValidSharePermission, validateAndNormalizeUsernames, checkSharingLimits } = require('../utils/shareUtils');
const router = express.Router();
const { authenticate, requireOwnership, requireOwnershipOrUsernameAccess, requireSharedAuth, optionalSharedAuth, checkUsernameAccess } = require('../middleware/auth');
const emailService = require('../services/emailService');

// Shared routes (public access)
// Get shared task by token
router.get('/shared/:token', optionalSharedAuth, checkUsernameAccess(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if share has expired
    if (task.shareExpiresAt && new Date() > task.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Only increment view count and update last viewed time if user is authenticated
    if (req.user) {
      task.shareViewCount += 1;
      task.lastViewedAt = new Date();
      await task.save();
    }

    // Check if current user has username-based access
    const hasUsernameAccess = req.hasUsernameAccess || false;
    const effectivePermission = hasUsernameAccess ? 'editable' : task.sharePermission;

    res.json({
      success: true,
      data: {
        task,
        sharePermission: effectivePermission,
        hasUsernameAccess,
        shareStats: {
          viewCount: task.shareViewCount,
          lastViewedAt: task.lastViewedAt,
          shareCreatedAt: task.shareCreatedAt,
          shareExpiresAt: task.shareExpiresAt
        }
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching shared task');
  }
});

// Update shared task (if editable)
router.put('/shared/:token', optionalSharedAuth, checkUsernameAccess(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if share has expired
    if (task.shareExpiresAt && new Date() > task.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Check if user can edit (either has username access or task is editable)
    const canEdit = req.hasUsernameAccess || task.sharePermission === 'editable';

    if (!canEdit) {
      return res.status(403).json({
        success: false,
        error: 'This shared task is read-only'
      });
    }

    // Require authentication for editing
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to edit shared content'
      });
    }

    const { title, description, dueDate, project, tags, completed } = req.body;

    // Update only the fields that are provided
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (project !== undefined) task.project = project;
    if (tags !== undefined) task.tags = tags;
    if (completed !== undefined) task.completed = completed;

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Shared task updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating shared task');
  }
});

// Apply authentication middleware to all other routes
router.use(authenticate);

// Get all tasks
router.get('/', async (req, res) => {
  try {
    const { project, completed, dueDate, tags, search } = req.query;
    const filters = { userId: req.user._id };

    // Add filters based on query parameters
    if (project) filters.project = project;
    if (completed !== undefined) filters.completed = completed === 'true';
    if (dueDate) filters.dueDate = dueDate;
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      filters.tags = { $in: tagArray };
    }
    if (search) {
      filters.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const tasks = await Task.find(filters).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: tasks,
      count: tasks.length
    });
  } catch (error) {
    handleError(error, res, 'fetching tasks');
  }
});

// Get shared tasks that the current user has access to
router.get('/shared', authenticate, async (req, res) => {
  try {
    const currentUsername = req.user.username.toLowerCase();

    // Find tasks that are shared with the current user
    const sharedTasks = await Task.find({
      isShared: true,
      sharedUsernames: { $in: [currentUsername] },
      // Only include non-expired shares
      $or: [
        { shareExpiresAt: { $exists: false } },
        { shareExpiresAt: { $gt: new Date() } }
      ]
    }).populate('userId', 'firstName lastName email username');

    // Transform the data to include owner information
    const transformedTasks = sharedTasks.map(task => ({
      ...task.toObject(),
      owner: {
        firstName: task.userId?.firstName || 'Unknown',
        lastName: task.userId?.lastName || '',
        email: task.userId?.email || '',
        username: task.userId?.username || ''
      },
      isSharedWithMe: true
    }));

    res.json({
      success: true,
      data: transformedTasks,
      count: transformedTasks.length
    });
  } catch (error) {
    handleError(error, res, 'fetching shared tasks');
  }
});

// Get task limits information
router.get('/limits', authenticate, async (req, res) => {
  try {
    const userType = req.user.userType || 'basic';
    const taskLimits = {
      basic: 10,
      pro: Infinity,
      admin: Infinity
    };

    const limit = taskLimits[userType];
    const taskCount = await Task.countDocuments({ userId: req.user._id });

    res.json({
      success: true,
      data: {
        current: taskCount,
        limit: limit,
        unlimited: limit === Infinity,
        userType: userType,
        remaining: limit === Infinity ? null : Math.max(0, limit - taskCount)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching task limits');
  }
});

// Get sharing limits information
router.get('/sharing-limits', authenticate, async (req, res) => {
  try {
    const userType = req.user.userType || 'basic';
    const sharingLimits = {
      basic: 3,
      pro: Infinity,
      admin: Infinity
    };

    const limit = sharingLimits[userType];

    // Count total shared usernames across all user's tasks
    const userTasks = await Task.find({ userId: req.user._id });
    const totalSharedUsernames = userTasks.reduce((total, task) => {
      return total + (task.sharedUsernames ? task.sharedUsernames.length : 0);
    }, 0);

    res.json({
      success: true,
      data: {
        current: totalSharedUsernames,
        limit: limit,
        unlimited: limit === Infinity,
        userType: userType,
        remaining: limit === Infinity ? null : Math.max(0, limit - totalSharedUsernames)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching sharing limits');
  }
});

// Get task by ID
router.get('/:id', requireOwnership(Task), async (req, res) => {
  try {
    res.json({
      success: true,
      data: req.resource
    });
  } catch (error) {
    handleError(error, res, 'fetching task');
  }
});

// Create new task
router.post('/', async (req, res) => {
  try {
    const { title, description, dueDate, project, tags, completed, priority, estimatedTime } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        error: 'Task title is required'
      });
    }

    // Check task limits for basic users
    const userType = req.user.userType || 'basic';
    if (userType === 'basic') {
      const taskCount = await Task.countDocuments({ userId: req.user._id });
      if (taskCount >= 10) {
        return res.status(403).json({
          success: false,
          error: 'Task limit reached',
          message: 'Basic users can only create up to 10 tasks. Upgrade to Pro for unlimited tasks.'
        });
      }
    }

    // Validate project access
    let projectName = project || 'general';
    let projectOwnerId = req.user._id;

    // If a specific project is provided, check if user has access to it
    if (project && project !== 'general') {
      const Project = require('../models/Project');

      // First check if user owns the project
      let userProject = await Project.findOne({
        name: project,
        userId: req.user._id,
        active: true
      });

      // If user doesn't own it, check if it's shared with them
      if (!userProject) {
        const currentUsername = req.user.username.toLowerCase();
        const sharedProject = await Project.findOne({
          name: project,
          isShared: true,
          sharedUsernames: { $in: [currentUsername] },
          active: true,
          // Only include non-expired shares
          $or: [
            { shareExpiresAt: { $exists: false } },
            { shareExpiresAt: { $gt: new Date() } }
          ]
        });

        if (sharedProject) {
          // User has access to shared project, use the project owner's ID
          projectOwnerId = sharedProject.userId;
          projectName = sharedProject.name;
        } else {
          return res.status(403).json({
            success: false,
            error: 'Access denied',
            message: 'You do not have access to this project'
          });
        }
      } else {
        // User owns the project
        projectName = userProject.name;
      }
    }

    const newTask = new Task({
      userId: projectOwnerId, // Use the project owner's ID
      title: title,
      description: description || '',
      dueDate: dueDate || null,
      project: projectName,
      tags: tags || [],
      completed: completed || false,
      priority: priority || 'medium',
      estimatedTime: estimatedTime || 0
    });

    const savedTask = await newTask.save();

    res.status(201).json({
      success: true,
      data: savedTask,
      message: 'Task created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating task');
  }
});

// Update task
router.put('/:id', requireOwnershipOrUsernameAccess(Task), async (req, res) => {
  try {
    const { title, description, dueDate, project, tags, completed, priority, estimatedTime } = req.body;

    const task = req.resource;

    // Update only the fields that are provided
    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (dueDate !== undefined) task.dueDate = dueDate;
    if (project !== undefined) task.project = project;
    if (tags !== undefined) task.tags = tags;
    if (completed !== undefined) task.completed = completed;
    if (priority !== undefined) task.priority = priority;
    if (estimatedTime !== undefined) task.estimatedTime = estimatedTime;

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Task updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating task');
  }
});

// Delete task
router.delete('/:id', requireOwnershipOrUsernameAccess(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Only allow deletion if user is the owner
    // Shared users should use "leave" instead of "delete"
    const canDelete = req.user._id.toString() === task.userId.toString();

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'Only the task owner can delete this task. Use "Leave" to remove yourself from shared tasks.'
      });
    }

    const deletedTask = await Task.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      data: deletedTask,
      message: 'Task deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting task');
  }
});

// Toggle task completion
router.patch('/:id/toggle', requireOwnershipOrUsernameAccess(Task), async (req, res) => {
  try {
    const task = req.resource;
    task.completed = !task.completed;
    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: `Task ${updatedTask.completed ? 'completed' : 'uncompleted'} successfully`
    });
  } catch (error) {
    handleError(error, res, 'toggling task completion');
  }
});

// Create share link for task
router.post('/:id/share', requireOwnership(Task), async (req, res) => {
  try {
    const { sharedUsernames = [] } = req.body;

    // Validate and normalize usernames
    const normalizedUsernames = validateAndNormalizeUsernames(sharedUsernames);

    // Verify that all usernames exist
    if (normalizedUsernames.length > 0) {
      const existingUsers = await User.find({
        username: { $in: normalizedUsernames.map(u => new RegExp(`^${u}$`, 'i')) }
      });

      const foundUsernames = existingUsers.map(user => user.username.toLowerCase());
      const notFoundUsernames = normalizedUsernames.filter(username =>
        !foundUsernames.includes(username)
      );

      if (notFoundUsernames.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Some usernames not found',
          message: `The following usernames do not exist: ${notFoundUsernames.join(', ')}`
        });
      }
    }

    const task = req.resource;
    const previousUsernames = Array.isArray(task.sharedUsernames) ? task.sharedUsernames : [];

    // Check sharing limits for basic users
    const userType = req.user.userType || 'basic';
    const currentCount = previousUsernames.length;
    const newCount = normalizedUsernames.length;

    const limitCheck = checkSharingLimits(userType, currentCount, newCount);

    if (!limitCheck.canShare) {
      return res.status(403).json({
        success: false,
        error: 'Sharing limit exceeded',
        message: `Basic users can only share with up to ${limitCheck.limit} usernames. You currently have ${currentCount} shared usernames and are trying to add ${newCount} more. Upgrade to Pro for unlimited collaboration.`,
        limitInfo: {
          current: currentCount,
          limit: limitCheck.limit,
          remaining: limitCheck.remaining,
          userType: userType
        }
      });
    }

    // Generate new share token if not already shared
    if (!task.shareToken) {
      task.shareToken = generateShareToken();
      task.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      task.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    // Always set to readonly - only username-based access allows editing
    task.sharePermission = 'readonly';
    task.isShared = true;
    task.sharedUsernames = normalizedUsernames;

    const updatedTask = await task.save();
    const shareUrl = generateShareUrl('task', task.shareToken);

    // Send notification to newly added usernames (async, non-blocking)
    const newUsernames = normalizedUsernames.filter(username => !previousUsernames.includes(username));
    if (newUsernames.length > 0) {
      const inviter = req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : req.user.email;
      newUsernames.forEach(username => {
        emailService.sendSharedAccessEmail(
          username,
          'task',
          task.title,
          inviter,
          shareUrl
        ).catch(err => console.error('Failed to send shared access email:', err));
      });
    }

    res.json({
      success: true,
      data: {
        task: updatedTask,
        shareUrl,
        shareToken: task.shareToken,
        sharedUsernames: normalizedUsernames
      },
      message: 'Share link created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating share link');
  }
});

// Disable sharing for task
router.delete('/:id/share', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    task.shareToken = null;
    task.sharePermission = 'readonly';
    task.isShared = false;
    task.shareViewCount = 0;
    task.lastViewedAt = null;
    task.shareCreatedAt = null;
    task.shareExpiresAt = null;
    task.sharedUsernames = [];

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Sharing disabled successfully'
    });
  } catch (error) {
    handleError(error, res, 'disabling sharing');
  }
});

// Start timer for task
router.post('/:id/start-timer', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if timer is already running
    if (task.timeTracking.isRunning) {
      return res.status(400).json({
        success: false,
        error: 'Timer is already running for this task'
      });
    }

    // Start the timer
    task.timeTracking.isRunning = true;
    task.timeTracking.startTime = new Date();

    // Add a new session
    task.timeTracking.sessions.push({
      startTime: new Date(),
      endTime: null,
      duration: 0
    });

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Timer started successfully'
    });
  } catch (error) {
    handleError(error, res, 'starting timer');
  }
});

// Stop timer for task
router.post('/:id/stop-timer', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if timer is not running
    if (!task.timeTracking.isRunning) {
      return res.status(400).json({
        success: false,
        error: 'Timer is not running for this task'
      });
    }

    const endTime = new Date();
    let sessionDuration = 0;
    if (task.timeTracking.startTime && !isNaN(new Date(task.timeTracking.startTime).getTime())) {
      sessionDuration = Math.floor((endTime - new Date(task.timeTracking.startTime)) / 1000); // Duration in seconds
    } else {
      console.warn('Warning: startTime is invalid or null for task', task._id);
      sessionDuration = 0;
    }

    // Stop the timer
    task.timeTracking.isRunning = false;
    task.timeTracking.startTime = null;
    task.timeTracking.totalTime += sessionDuration;

    // Update the last session
    if (task.timeTracking.sessions.length > 0) {
      const lastSession = task.timeTracking.sessions[task.timeTracking.sessions.length - 1];
      lastSession.endTime = endTime;
      lastSession.duration = sessionDuration;
    }

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: {
        task: updatedTask,
        sessionDuration: sessionDuration
      },
      message: 'Timer stopped successfully'
    });
  } catch (error) {
    handleError(error, res, 'stopping timer');
  }
});

// Get time summary for task
router.get('/:id/time-summary', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Calculate session count
    const sessionCount = task.timeTracking.sessions.length;

    // Calculate total time (including current session if running)
    let totalTime = task.timeTracking.totalTime;
    if (task.timeTracking.isRunning && task.timeTracking.startTime) {
      const currentSessionDuration = Math.floor((new Date() - task.timeTracking.startTime) / 1000);
      totalTime += currentSessionDuration;
    }

    res.json({
      success: true,
      data: {
        isActive: task.timeTracking.isRunning,
        totalTime: totalTime,
        sessionCount: sessionCount,
        estimatedTime: task.estimatedTime,
        sessions: task.timeTracking.sessions
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching time summary');
  }
});

// Update estimated time for task
router.put('/:id/estimated-time', requireOwnership(Task), async (req, res) => {
  try {
    const { estimatedTime } = req.body;

    if (estimatedTime === undefined || estimatedTime === null) {
      return res.status(400).json({
        success: false,
        error: 'Estimated time is required'
      });
    }

    if (typeof estimatedTime !== 'number' || estimatedTime < 0) {
      return res.status(400).json({
        success: false,
        error: 'Estimated time must be a non-negative number'
      });
    }

    const task = req.resource;
    task.estimatedTime = estimatedTime;
    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Estimated time updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating estimated time');
  }
});

// Leave shared task
router.post('/:id/leave', requireOwnershipOrUsernameAccess(Task), async (req, res) => {
  try {
    const task = req.resource;
    const currentUsername = req.user.username.toLowerCase();

    // Check if user is the owner
    if (task.userId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        error: 'Cannot leave own task',
        message: 'You cannot leave a task that you own. Use delete instead.'
      });
    }

    // Check if user has username-based access
    if (!req.hasUsernameAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'You do not have access to leave this task'
      });
    }

    // Remove current user from sharedUsernames
    if (task.sharedUsernames && task.sharedUsernames.includes(currentUsername)) {
      task.sharedUsernames = task.sharedUsernames.filter(username => username !== currentUsername);

      // If no more shared users, disable sharing
      if (task.sharedUsernames.length === 0) {
        task.isShared = false;
        task.shareToken = null;
        task.sharePermission = 'readonly';
        task.shareViewCount = 0;
        task.lastViewedAt = null;
        task.shareCreatedAt = null;
        task.shareExpiresAt = null;
      }

      const updatedTask = await task.save();

      res.json({
        success: true,
        data: updatedTask,
        message: 'Successfully left the shared task'
      });
    } else {
      return res.status(400).json({
        success: false,
        error: 'Not shared with user',
        message: 'You are not currently shared with this task'
      });
    }
  } catch (error) {
    handleError(error, res, 'leaving shared task');
  }
});

// Error handling middleware
const handleError = (error, res, operation = 'operation') => {
  console.error(`Error ${operation}:`, error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: `Failed to ${operation}`
  });
};

module.exports = router;
