const express = require('express');
const Project = require('../models/Project');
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
    const existingProject = await Project.findOne({ name: name.toLowerCase() });
    if (existingProject) {
      return res.status(400).json({
        success: false,
        error: 'Project with this name already exists'
      });
    }

    const newProject = new Project({
      name: name.toLowerCase(),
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

module.exports = router;
