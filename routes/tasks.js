const express = require('express');
const Task = require('../models/Task');
const router = express.Router();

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
    console.error('Error fetching tasks:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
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
    console.error('Error fetching task:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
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
    console.error('Error creating task:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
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
    console.error('Error updating task:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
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
    console.error('Error deleting task:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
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
    console.error('Error toggling task completion:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

module.exports = router;
