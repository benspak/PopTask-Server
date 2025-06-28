const express = require('express');
const Project = require('../models/Project');
const { generateShareToken, generateShareUrl, isValidSharePermission } = require('../utils/shareUtils');
const router = express.Router();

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
    const projects = await Project.find({ active: true }).sort({ name: 1 });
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
router.get('/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }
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
    const { name, description, color } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Project name is required'
      });
    }

    // Check if project already exists
    const existingProject = await Project.findOne({ name: name });
    if (existingProject) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists'
      });
    }

    const newProject = new Project({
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
router.put('/:id', async (req, res) => {
  try {
    const { name, description, color } = req.body;

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      {
        name: name,
        description: description,
        color: color
      },
      { new: true, runValidators: true }
    );

    if (!updatedProject) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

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
router.delete('/:id', async (req, res) => {
  try {
    const deletedProject = await Project.findByIdAndDelete(req.params.id);

    if (!deletedProject) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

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
router.post('/:id/share', async (req, res) => {
  try {
    const { permission = 'readonly' } = req.body;

    if (!isValidSharePermission(permission)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid permission. Must be "readonly" or "editable"'
      });
    }

    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    // Generate new share token if not already shared
    if (!project.shareToken) {
      project.shareToken = generateShareToken();
      project.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      project.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    project.sharePermission = permission;
    project.isShared = true;

    const updatedProject = await project.save();
    const shareUrl = generateShareUrl('project', project.shareToken);

    res.json({
      success: true,
      data: {
        project: updatedProject,
        shareUrl,
        shareToken: project.shareToken
      },
      message: 'Share link created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating share link');
  }
});

// Get shared project by token
router.get('/shared/:token', async (req, res) => {
  try {
    const project = await Project.findOne({
      shareToken: req.params.token,
      isShared: true
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Shared project not found or no longer available'
      });
    }

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Increment view count and update last viewed time
    project.shareViewCount += 1;
    project.lastViewedAt = new Date();
    await project.save();

    res.json({
      success: true,
      data: {
        project,
        sharePermission: project.sharePermission,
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
router.put('/shared/:token', async (req, res) => {
  try {
    const project = await Project.findOne({
      shareToken: req.params.token,
      isShared: true
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Shared project not found or no longer available'
      });
    }

    // Check if share has expired
    if (project.shareExpiresAt && new Date() > project.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    if (project.sharePermission !== 'editable') {
      return res.status(403).json({
        success: false,
        error: 'This shared project is read-only'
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

// Disable sharing for project
router.delete('/:id/share', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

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
