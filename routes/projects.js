const express = require('express');
const Project = require('../models/Project');
const { generateShareToken, generateShareUrl, isValidSharePermission, validateAndNormalizeEmails } = require('../utils/shareUtils');
const { authenticate, requireOwnership, requireSharedAuth, optionalSharedAuth, checkEmailAccess } = require('../middleware/auth');
const emailService = require('../services/emailService');
const router = express.Router();

// Shared routes (public access)
// Get shared project by token
router.get('/shared/:token', optionalSharedAuth, checkEmailAccess(Project), async (req, res) => {
  try {
    const project = req.resource;

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Get tasks for this project
    const Task = require('../models/Task');
    const tasks = await Task.find({
      project: project.name,
      userId: project.userId
    }).select('title description completed timeTracking dueDate tags createdAt updatedAt');

    // Calculate project statistics
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Calculate total time tracked
    const totalTimeTracked = tasks.reduce((total, task) => {
      return total + (task.timeTracking?.totalTime || 0);
    }, 0);

    // Only increment view count and update last viewed time if user is authenticated
    if (req.user) {
      project.shareViewCount += 1;
      project.lastViewedAt = new Date();
      await project.save();
    }

    // Check if current user has email-based access
    const hasEmailAccess = req.hasEmailAccess || false;
    const effectivePermission = hasEmailAccess ? 'editable' : project.sharePermission;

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
          totalTimeTracked
        },
        sharePermission: effectivePermission,
        hasEmailAccess,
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
router.put('/shared/:token', optionalSharedAuth, checkEmailAccess(Project), async (req, res) => {
  try {
    const project = req.resource;

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Check if user can edit (either has email access or project is editable)
    const canEdit = req.hasEmailAccess || project.sharePermission === 'editable';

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

// Get all projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ userId: req.user._id, active: true }).sort({ name: 1 });
    res.json({
      success: true,
      data: projects,
      count: projects.length
    });
  } catch (error) {
    handleError(error, res, 'fetching projects');
  }
});

// Get project by ID
router.get('/:id', requireOwnership(Project), async (req, res) => {
  try {
    res.json({
      success: true,
      data: req.resource
    });
  } catch (error) {
    handleError(error, res, 'fetching project');
  }
});

// Create new project
router.post('/', async (req, res) => {
  try {
    const { name, description, color } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required'
      });
    }

    // Check if project already exists for this user
    const existingProject = await Project.findOne({ userId: req.user._id, name: name });
    if (existingProject) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists'
      });
    }

    const newProject = new Project({
      userId: req.user._id, // Set the project owner
      name: name,
      description: description || '',
      color: color || '#3182CE'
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
router.put('/:id', requireOwnership(Project), async (req, res) => {
  try {
    const { name, description, color } = req.body;

    const project = req.resource;

    // Update only the fields that are provided
    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    if (color !== undefined) project.color = color;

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
router.delete('/:id', requireOwnership(Project), async (req, res) => {
  try {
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
    const { allowedEmails = [] } = req.body;

    // Validate and normalize email addresses
    const normalizedEmails = validateAndNormalizeEmails(allowedEmails);

    const project = req.resource;
    const previousEmails = Array.isArray(project.allowedEmails) ? project.allowedEmails : [];

    // Generate new share token if not already shared
    if (!project.shareToken) {
      project.shareToken = generateShareToken();
      project.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      project.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    // Always set to readonly - only email-based access allows editing
    project.sharePermission = 'readonly';
    project.isShared = true;
    project.allowedEmails = normalizedEmails;

    const updatedProject = await project.save();
    const shareUrl = generateShareUrl('project', project.shareToken);

    // Send notification to newly added emails (async, non-blocking)
    const newEmails = normalizedEmails.filter(email => !previousEmails.includes(email));
    if (newEmails.length > 0) {
      const inviter = req.user.firstName ? `${req.user.firstName} ${req.user.lastName || ''}`.trim() : req.user.email;
      newEmails.forEach(email => {
        emailService.sendSharedAccessEmail(
          email,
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
        allowedEmails: normalizedEmails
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

module.exports = router;
