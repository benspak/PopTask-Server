const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Task = require('../models/Task');
const Project = require('../models/Project');
const Client = require('../models/Client');
const Company = require('../models/Company');

// Get initial dashboard data in one request
router.get('/initial-data', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get all data in parallel
    const [tasks, projects, sharedTasks, sharedProjects, clients, companies] = await Promise.all([
      Task.find({ userId }).sort({ createdAt: -1 }),
      Project.find({ userId }).sort({ createdAt: -1 }),
      Task.find({
        $or: [
          { sharedWith: { $in: [req.user.username] } },
          { sharedWith: { $in: [req.user.email] } }
        ]
      }).populate('userId', 'username firstName lastName'),
      Project.find({
        $or: [
          { sharedWith: { $in: [req.user.username] } },
          { sharedWith: { $in: [req.user.email] } }
        ]
      }).populate('userId', 'username firstName lastName'),
      Client.find({ userId }).sort({ createdAt: -1 }),
      Company.find({ userId }).sort({ createdAt: -1 })
    ]);

    res.json({
      success: true,
      data: {
        tasks,
        projects,
        sharedTasks,
        sharedProjects,
        clients,
        companies
      }
    });
  } catch (error) {
    console.error('Dashboard initial data error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to load dashboard data'
    });
  }
});

module.exports = router;
