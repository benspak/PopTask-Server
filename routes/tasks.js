const express = require('express');
const Task = require('../models/Task');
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

// Get all tasks
router.get('/', async (req, res) => {
  try {
    const { project, tag, completed, search } = req.query;
    let query = {};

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
router.get('/:id', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }
    res.json({
      success: true,
      data: task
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
router.put('/:id', async (req, res) => {
  try {
    const { title, description, dueDate, project, tags, completed } = req.body;

    // Find the task first to preserve existing fields like fileAttachments
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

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
router.delete('/:id', async (req, res) => {
  try {
    const deletedTask = await Task.findByIdAndDelete(req.params.id);

    if (!deletedTask) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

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
router.patch('/:id/toggle', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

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
router.post('/:id/share', async (req, res) => {
  try {
    const { permission = 'readonly' } = req.body;

    if (!isValidSharePermission(permission)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid permission. Must be "readonly" or "editable"'
      });
    }

    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

    // Generate new share token if not already shared
    if (!task.shareToken) {
      task.shareToken = generateShareToken();
      task.shareCreatedAt = new Date();
      // Set expiration to 1 year from now (optional)
      task.shareExpiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    }

    task.sharePermission = permission;
    task.isShared = true;

    const updatedTask = await task.save();
    const shareUrl = generateShareUrl('task', task.shareToken);

    res.json({
      success: true,
      data: {
        task: updatedTask,
        shareUrl,
        shareToken: task.shareToken
      },
      message: 'Share link created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating share link');
  }
});

// Get shared task by token
router.get('/shared/:token', async (req, res) => {
  try {
    const task = await Task.findOne({
      shareToken: req.params.token,
      isShared: true
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Shared task not found or no longer available'
      });
    }

    // Check if share has expired
    if (task.shareExpiresAt && new Date() > task.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    // Increment view count and update last viewed time
    task.shareViewCount += 1;
    task.lastViewedAt = new Date();
    await task.save();

    res.json({
      success: true,
      data: {
        task,
        sharePermission: task.sharePermission,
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
router.put('/shared/:token', async (req, res) => {
  try {
    const task = await Task.findOne({
      shareToken: req.params.token,
      isShared: true
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Shared task not found or no longer available'
      });
    }

    // Check if share has expired
    if (task.shareExpiresAt && new Date() > task.shareExpiresAt) {
      return res.status(410).json({
        success: false,
        error: 'This share link has expired'
      });
    }

    if (task.sharePermission !== 'editable') {
      return res.status(403).json({
        success: false,
        error: 'This shared task is read-only'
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

// Disable sharing for task
router.delete('/:id/share', async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) {
      return res.status(404).json({
        success: false,
        error: 'Task not found'
      });
    }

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

module.exports = router;
