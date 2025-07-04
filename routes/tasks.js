const express = require('express');
const Task = require('../models/Task');
const { generateShareToken, generateShareUrl, isValidSharePermission, validateAndNormalizeEmails } = require('../utils/shareUtils');
const router = express.Router();
const { authenticate, requireOwnership, requireSharedAuth, optionalSharedAuth, checkEmailAccess } = require('../middleware/auth');
const emailService = require('../services/emailService');

// Shared routes (public access)
// Get shared task by token
router.get('/shared/:token', optionalSharedAuth, checkEmailAccess(Task), async (req, res) => {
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

    // Check if current user has email-based access
    const hasEmailAccess = req.hasEmailAccess || false;
    const effectivePermission = hasEmailAccess ? 'editable' : task.sharePermission;

    res.json({
      success: true,
      data: {
        task,
        sharePermission: effectivePermission,
        hasEmailAccess,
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
router.put('/shared/:token', optionalSharedAuth, checkEmailAccess(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if share has expired
    if (task.shareExpiresAt && new Date() > task.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Check if user can edit (either has email access or task is editable)
    const canEdit = req.hasEmailAccess || task.sharePermission === 'editable';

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

// Utility function to handle errors consistently
const handleError = (error, res, operation = 'operation') => {
  console.error(`Error ${operation}:`, error.message);

  const isProduction = process.env.NODE_ENV === 'production';

  // Handle specific error types
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'Validation Error',
      message: 'Please check your input data and try again.'
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: 'Invalid Data',
      message: 'The provided data is not in the correct format.'
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      error: 'Duplicate Entry',
      message: 'This item already exists.'
    });
  }

  // Generic error response
  res.status(500).json({
    success: false,
    error: 'Server Error',
    message: isProduction
      ? 'Something went wrong. Please try again later.'
      : error.message
  });
};

// Get all tasks
router.get('/', async (req, res) => {
  try {
    const { project, tag, completed, search } = req.query;
    let query = { userId: req.user._id }; // Only get tasks owned by the authenticated user

    // Filter by project
    if (project) {
      query.project = project;
    }

    // Filter by tag
    if (tag) {
      query.tags = tag;
    }

    // Filter by completion status
    if (completed !== undefined) {
      query.completed = completed === 'true';
    }

    // Search in title and description
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const tasks = await Task.find(query).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: tasks,
      count: tasks.length
    });
  } catch (error) {
    handleError(error, res, 'fetching tasks');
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
    const { title, description, dueDate, project, tags, completed } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        error: 'Title is required'
      });
    }

    const newTask = new Task({
      userId: req.user._id, // Set the task owner
      title,
      description: description || '',
      dueDate: dueDate || new Date().toISOString().split('T')[0],
      project: project || 'general',
      tags: tags || [],
      completed: completed || false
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
router.put('/:id', requireOwnership(Task), async (req, res) => {
  try {
    const { title, description, dueDate, project, tags, completed } = req.body;

    // Use the task from middleware
    const task = req.resource;

    // Filter out old file attachments that don't have the required data field
    if (task.fileAttachments && task.fileAttachments.length > 0) {
      task.fileAttachments = task.fileAttachments.filter(file => file.data);
    }

    // Update only the fields that are provided, preserving fileAttachments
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
      message: 'Task updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating task');
  }
});

// Delete task
router.delete('/:id', requireOwnership(Task), async (req, res) => {
  try {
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
router.patch('/:id/toggle', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Filter out old file attachments that don't have the required data field
    if (task.fileAttachments && task.fileAttachments.length > 0) {
      task.fileAttachments = task.fileAttachments.filter(file => file.data);
    }

    task.completed = !task.completed;
    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Task completion toggled successfully'
    });
  } catch (error) {
    handleError(error, res, 'toggling task completion');
  }
});

// Create share link for task
router.post('/:id/share', requireOwnership(Task), async (req, res) => {
  try {
    const { allowedEmails = [] } = req.body;

    // Validate and normalize email addresses
    const normalizedEmails = validateAndNormalizeEmails(allowedEmails);

    const task = req.resource;
    const previousEmails = Array.isArray(task.allowedEmails) ? task.allowedEmails : [];

    // Generate new share token if not already shared
    if (!task.shareToken) {
      task.shareToken = generateShareToken();
      task.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      task.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    // Always set to readonly - only email-based access allows editing
    task.sharePermission = 'readonly';
    task.isShared = true;
    task.allowedEmails = normalizedEmails;

    const updatedTask = await task.save();
    const shareUrl = generateShareUrl('task', task.shareToken);

    // Send notification to newly added emails (async, non-blocking)
    const newEmails = normalizedEmails.filter(email => !previousEmails.includes(email));
    if (newEmails.length > 0) {
      const inviter = req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : req.user.email;
      newEmails.forEach(email => {
        emailService.sendSharedAccessEmail(
          email,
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
        allowedEmails: normalizedEmails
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

// Get task limits information
router.get('/limits', async (req, res) => {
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

// Start time tracking for a task
router.post('/:id/start-timer', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    // Check if timer is already running
    if (task.timeTracking?.isActive) {
      return res.status(400).json({
        success: false,
        error: 'Timer already running',
        message: 'This task already has an active timer'
      });
    }

    // Initialize timeTracking if it doesn't exist
    if (!task.timeTracking) {
      task.timeTracking = {
        isActive: false,
        totalTime: 0,
        sessions: []
      };
    }

    // Start new session
    const newSession = {
      startTime: new Date(),
      endTime: null,
      duration: 0,
      notes: ''
    };

    task.timeTracking.sessions.push(newSession);
    task.timeTracking.isActive = true;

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

// Stop time tracking for a task
router.post('/:id/stop-timer', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    if (!task.timeTracking?.isActive) {
      return res.status(400).json({
        success: false,
        error: 'No active timer',
        message: 'No timer is currently running for this task'
      });
    }

    // Find the active session
    const activeSession = task.timeTracking.sessions.find(session => !session.endTime);
    if (!activeSession) {
      return res.status(400).json({
        success: false,
        error: 'No active session found'
      });
    }

    // Calculate duration
    const endTime = new Date();
    const duration = Math.floor((endTime - activeSession.startTime) / 1000); // Duration in seconds

    // Update session
    activeSession.endTime = endTime;
    activeSession.duration = duration;

    // Update total time
    task.timeTracking.totalTime += duration;
    task.timeTracking.isActive = false;

    const updatedTask = await task.save();

    res.json({
      success: true,
      data: updatedTask,
      message: 'Timer stopped successfully',
      sessionDuration: duration
    });
  } catch (error) {
    handleError(error, res, 'stopping timer');
  }
});

// Get time tracking summary
router.get('/:id/time-summary', requireOwnership(Task), async (req, res) => {
  try {
    const task = req.resource;

    if (!task.timeTracking) {
      return res.json({
        success: true,
        data: {
          totalTime: 0,
          sessionCount: 0,
          isActive: false,
          estimatedTime: null
        }
      });
    }

    const totalTime = task.timeTracking.totalTime;
    const sessionCount = task.timeTracking.sessions.length;
    const isActive = task.timeTracking.isActive;
    const estimatedTime = task.timeTracking.estimatedTime;

    res.json({
      success: true,
      data: {
        totalTime,
        sessionCount,
        isActive,
        estimatedTime,
        formattedTotalTime: formatTime(totalTime)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching time summary');
  }
});

// Update estimated time
router.put('/:id/estimated-time', requireOwnership(Task), async (req, res) => {
  try {
    const { estimatedTime } = req.body; // in minutes

    if (estimatedTime !== undefined && estimatedTime < 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid estimated time',
        message: 'Estimated time must be a positive number'
      });
    }

    const task = req.resource;

    if (!task.timeTracking) {
      task.timeTracking = {
        isActive: false,
        totalTime: 0,
        sessions: []
      };
    }

    task.timeTracking.estimatedTime = estimatedTime;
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

// Utility function to format time
const formatTime = (seconds) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`;
  } else if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${remainingSeconds}s`;
  }
};

module.exports = router;
