const express = require('express');
const Project = require('../models/Project');
const User = require('../models/User');
const { generateShareToken, generateShareUrl, isValidSharePermission, validateAndNormalizeUsernames, checkSharingLimits } = require('../utils/shareUtils');
const { authenticate, requireOwnership, requireOwnershipOrUsernameAccess, requireSharedAuth, optionalSharedAuth, checkUsernameAccess } = require('../middleware/auth');
const emailService = require('../services/emailService');
const router = express.Router();

// Shared routes (public access)
// Get shared project by token
router.get('/shared/:token', optionalSharedAuth, checkUsernameAccess(Project), async (req, res) => {
  try {
    const project = req.resource;

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Get tasks for this project - improved query with case-insensitive matching
    const Task = require('../models/Task');

    // First try exact match
    let tasks = await Task.find({
      project: project.name,
      userId: project.userId
    }).select('title description completed timeTracking dueDate tags createdAt updatedAt estimatedTime');

    // If no tasks found, try case-insensitive match
    if (tasks.length === 0) {
      tasks = await Task.find({
        project: { $regex: new RegExp(`^${project.name}$`, 'i') },
        userId: project.userId
      }).select('title description completed timeTracking dueDate tags createdAt updatedAt estimatedTime');
    }

    // Debug logging
    console.log(`Shared project query for project "${project.name}" (ID: ${project._id}):`);
    console.log(`- Project owner: ${project.userId}`);
    console.log(`- Tasks found: ${tasks.length}`);
    if (tasks.length > 0) {
      console.log(`- Sample task project field: "${tasks[0].project}"`);
    }

    // Calculate project statistics
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.completed).length;
    const pendingTasks = totalTasks - completedTasks;

    // Calculate total proposed time (estimated time in minutes converted to seconds)
    const totalProposedTime = tasks.reduce((total, task) => {
      return total + ((task.estimatedTime || 0) * 60); // Convert minutes to seconds
    }, 0);

    // Calculate total time tracked
    const totalTimeTracked = tasks.reduce((total, task) => {
      return total + (task.timeTracking?.totalTime || 0);
    }, 0);

    // Calculate completion percentage and rate based on proposed time vs tracked time
    let completionPercentage = 0;
    let completionRate = 0;

    if (totalProposedTime > 0 && totalTimeTracked > 0) {
      completionPercentage = Math.round((totalTimeTracked / totalProposedTime) * 100);
      completionRate = Math.round((totalTimeTracked / totalProposedTime) * 100);
    } else if (totalTasks > 0) {
      // Fallback to task-based completion if no time data
      completionRate = Math.round((completedTasks / totalTasks) * 100);
    }

    // Debug statistics
    console.log(`- Project statistics:`, {
      totalTasks,
      completedTasks,
      pendingTasks,
      totalTimeTracked,
      totalProposedTime,
      completionRate
    });

    // Only increment view count and update last viewed time if user is authenticated
    if (req.user) {
      project.shareViewCount += 1;
      project.lastViewedAt = new Date();
      await project.save();
    }

    // Check if current user has username-based access
    const hasUsernameAccess = req.hasUsernameAccess || false;
    const effectivePermission = hasUsernameAccess ? 'editable' : project.sharePermission;

    res.json({
      success: true,
      data: {
        project,
        tasks,
        projectStats: {
          totalTasks,
          completedTasks,
          pendingTasks,
          completionRate,
          totalTimeTracked,
          totalProposedTime,
          completionPercentage
        },
        sharePermission: effectivePermission,
        hasUsernameAccess,
        shareStats: {
          viewCount: project.shareViewCount,
          lastViewedAt: project.lastViewedAt,
          shareCreatedAt: project.shareCreatedAt,
          shareExpiresAt: project.shareExpiresAt
        }
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching shared project');
  }
});

// Update shared project (if editable)
router.put('/shared/:token', optionalSharedAuth, checkUsernameAccess(Project), async (req, res) => {
  try {
    const project = req.resource;

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Check if user can edit (either has username access or project is editable)
    const canEdit = req.hasUsernameAccess || project.sharePermission === 'editable';

    if (!canEdit) {
      return res.status(403).json({
        success: false,
        error: 'This shared project is read-only'
      });
    }

    // Require authentication for editing
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to edit shared content'
      });
    }

    const { name, description, color } = req.body;

    // Update only the fields that are provided
    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    if (color !== undefined) project.color = color;

    const updatedProject = await project.save();

    res.json({
      success: true,
      data: updatedProject,
      message: 'Shared project updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating shared project');
  }
});

// Apply authentication middleware to all other routes
router.use(authenticate);

// Get all projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.user._id, active: true })
      .populate('clientId', 'name email company')
      .sort({ name: 1 });
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  } catch (error) {
    handleError(error, res, 'fetching projects');
  }
});

// Get shared projects that the current user has access to
router.get('/shared', authenticate, async (req, res) => {
  try {
    const currentUsername = req.user.username.toLowerCase();

    // Find projects that are shared with the current user
    const sharedProjects = await Project.find({
      isShared: true,
      sharedUsernames: { $in: [currentUsername] },
      active: true,
      // Only include non-expired shares
      $or: [
        { shareExpiresAt: { $exists: false } },
        { shareExpiresAt: { $gt: new Date() } }
      ]
    }).populate('userId', 'firstName lastName email username')
      .populate('clientId', 'name email company');

    // Transform the data to include owner information
    const transformedProjects = sharedProjects.map(project => ({
      ...project.toObject(),
      owner: {
        firstName: project.userId?.firstName || 'Unknown',
        lastName: project.userId?.lastName || '',
        email: project.userId?.email || '',
        username: project.userId?.username || ''
      },
      isSharedWithMe: true
    }));

    res.json({
      success: true,
      data: transformedProjects,
      count: transformedProjects.length
    });
  } catch (error) {
    handleError(error, res, 'fetching shared projects');
  }
});

// Get project limits information
router.get('/limits', authenticate, async (req, res) => {
  try {
    const userType = req.user.userType || 'basic';
    const projectLimits = {
      basic: 5,
      pro: Infinity,
      admin: Infinity
    };

    const limit = projectLimits[userType];
    const projectCount = await Project.countDocuments({ userId: req.user._id, active: true });

    res.json({
      success: true,
      data: {
        current: projectCount,
        limit: limit,
        unlimited: limit === Infinity,
        userType: userType,
        remaining: limit === Infinity ? null : Math.max(0, limit - projectCount)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching project limits');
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

    // Count total shared usernames across all user's projects
    const userProjects = await Project.find({ userId: req.user._id });
    const totalSharedUsernames = userProjects.reduce((total, project) => {
      return total + (project.sharedUsernames ? project.sharedUsernames.length : 0);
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

// Get project by ID
router.get('/:id', requireOwnership(Project), async (req, res) => {
  try {
    // Populate client information
    const project = await Project.findById(req.params.id).populate('clientId', 'name email company');
    res.json({
      success: true,
      data: project
    });
  } catch (error) {
    handleError(error, res, 'fetching project');
  }
});

// Create new project
router.post('/', async (req, res) => {
  try {
    const { name, description, color, clientId } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required'
      });
    }

    // Normalize project name
    const normalizedName = name.trim();

    // Check project limits for basic users
    const userType = req.user.userType || 'basic';
    if (userType === 'basic') {
      const projectCount = await Project.countDocuments({ userId: req.user._id, active: true });
      if (projectCount >= 5) {
        return res.status(403).json({
          success: false,
          error: 'Project limit reached',
          message: 'Basic users can only create up to 5 projects. Upgrade to Pro for unlimited projects.'
        });
      }
    }

    // Check for existing project with same name for this user (case-insensitive)
    const existingProject = await Project.findOne({
      userId: req.user._id,
      name: { $regex: `^${normalizedName}$`, $options: 'i' },
      active: true
    });

    if (existingProject) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists',
        message: 'You already have a project with this name. Please choose a different name.'
      });
    }

    const newProject = new Project({
      userId: req.user._id,
      name: normalizedName,
      description: description || '',
      color: color || '#3182CE',
      clientId: clientId || null
    });

    const savedProject = await newProject.save();

    res.status(201).json({
      success: true,
      data: savedProject,
      message: 'Project created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating project');
  }
});

// Update project
router.put('/:id', authenticate, requireOwnershipOrUsernameAccess(Project), async (req, res) => {
  try {
    const { name, description, color, clientId } = req.body;

    const project = req.resource;

    // If name is being updated, check for uniqueness for this user
    if (name !== undefined && name.trim() !== project.name) {
      const normalizedName = name.trim();

      // Check for existing project with same name for this user (case-insensitive)
      const existingProject = await Project.findOne({
        userId: req.user._id,
        name: { $regex: `^${normalizedName}$`, $options: 'i' },
        active: true,
        _id: { $ne: project._id }
      });

      if (existingProject) {
        return res.status(400).json({
          success: false,
          error: 'Project with this name already exists',
          message: 'You already have a project with this name. Please choose a different name.'
        });
      }
      project.name = normalizedName;
    }

    if (description !== undefined) project.description = description;
    if (color !== undefined) project.color = color;
    if (clientId !== undefined) project.clientId = clientId;

    const updatedProject = await project.save();

    res.json({
      success: true,
      data: updatedProject,
      message: 'Project updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating project');
  }
});

// Delete project
router.delete('/:id', authenticate, requireOwnershipOrUsernameAccess(Project), async (req, res) => {
  try {
    const project = req.resource;

    // Only allow deletion if user is the owner
    // Shared users should use "leave" instead of "delete"
    const canDelete = req.user._id.toString() === project.userId.toString();

    if (!canDelete) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'Only the project owner can delete this project. Use "Leave" to remove yourself from shared projects.'
      });
    }

    const deletedProject = await Project.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      data: deletedProject,
      message: 'Project deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting project');
  }
});

// Create share link for project
router.post('/:id/share', requireOwnership(Project), async (req, res) => {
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

    const project = req.resource;
    const previousUsernames = Array.isArray(project.sharedUsernames) ? project.sharedUsernames : [];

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
    if (!project.shareToken) {
      project.shareToken = generateShareToken();
      project.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      project.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    // Always set to readonly - only username-based access allows editing
    project.sharePermission = 'readonly';
    project.isShared = true;
    project.sharedUsernames = normalizedUsernames;

    const updatedProject = await project.save();
    const shareUrl = generateShareUrl('project', project.shareToken);

    // Send notification to newly added usernames (async, non-blocking)
    const newUsernames = normalizedUsernames.filter(username => !previousUsernames.includes(username));
    if (newUsernames.length > 0) {
      const inviter = req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : req.user.email;
      newUsernames.forEach(username => {
        emailService.sendSharedAccessEmail(
          username,
          'project',
          project.name,
          inviter,
          shareUrl
        ).catch(err => console.error('Failed to send shared access email:', err));
      });
    }

    res.json({
      success: true,
      data: {
        project: updatedProject,
        shareUrl,
        shareToken: project.shareToken,
        sharedUsernames: normalizedUsernames
      },
      message: 'Share link created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating share link');
  }
});

// Disable sharing for project
router.delete('/:id/share', requireOwnership(Project), async (req, res) => {
  try {
    const project = req.resource;

    project.shareToken = null;
    project.sharePermission = 'readonly';
    project.isShared = false;
    project.shareViewCount = 0;
    project.lastViewedAt = null;
    project.shareCreatedAt = null;
    project.shareExpiresAt = null;
    project.sharedUsernames = [];

    const updatedProject = await project.save();

    res.json({
      success: true,
      data: updatedProject,
      message: 'Sharing disabled successfully'
    });
  } catch (error) {
    handleError(error, res, 'disabling sharing');
  }
});

// Leave shared project
router.post('/:id/leave', authenticate, requireOwnershipOrUsernameAccess(Project), async (req, res) => {
  try {
    const project = req.resource;
    const currentUsername = req.user.username.toLowerCase();

    // Check if user is the owner
    if (project.userId.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        error: 'Cannot leave own project',
        message: 'You cannot leave a project that you own. Use delete instead.'
      });
    }

    // Check if user has username-based access
    if (!req.hasUsernameAccess) {
      return res.status(403).json({
        success: false,
        error: 'Access denied',
        message: 'You do not have access to leave this project'
      });
    }

    // Remove current user from sharedUsernames
    if (project.sharedUsernames && project.sharedUsernames.includes(currentUsername)) {
      project.sharedUsernames = project.sharedUsernames.filter(username => username !== currentUsername);

      // If no more shared users, disable sharing
      if (project.sharedUsernames.length === 0) {
        project.isShared = false;
        project.shareToken = null;
        project.sharePermission = 'readonly';
        project.shareViewCount = 0;
        project.lastViewedAt = null;
        project.shareCreatedAt = null;
        project.shareExpiresAt = null;
      }

      const updatedProject = await project.save();

      res.json({
        success: true,
        data: updatedProject,
        message: 'Successfully left the shared project'
      });
    } else {
      return res.status(400).json({
        success: false,
        error: 'Not shared with user',
        message: 'You are not currently shared with this project'
      });
    }
  } catch (error) {
    handleError(error, res, 'leaving shared project');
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
