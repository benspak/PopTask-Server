const express = require('express');
const router = express.Router();
const Client = require('../models/Client');
const Project = require('../models/Project');
const { authenticate } = require('../middleware/auth');

// Helper function to handle errors consistently
const handleError = (error, res, operation) => {
  console.error(`Error ${operation}:`, error);
  res.status(500).json({
    success: false,
    error: 'Server error',
    message: `Failed to ${operation}. Please try again.`
  });
};

// Get client limits information
router.get('/limits', authenticate, async (req, res) => {
  try {
    const userType = req.user.userType || 'basic';
    const clientLimits = {
      basic: 3,
      pro: Infinity,
      admin: Infinity
    };

    const limit = clientLimits[userType];
    const clientCount = await Client.countDocuments({ createdBy: req.user._id });

    res.json({
      success: true,
      data: {
        current: clientCount,
        limit: limit,
        unlimited: limit === Infinity,
        userType: userType,
        remaining: limit === Infinity ? null : Math.max(0, limit - clientCount)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching client limits');
  }
});

router.get('/', authenticate, async (req, res) => {
  try {
    const clients = await Client.find({ createdBy: req.user._id });
    res.json(clients);
  } catch (error) {
    handleError(error, res, 'fetching clients');
  }
});

router.post('/', authenticate, async (req, res) => {
  try {
    const { name, email, company, notes } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Client name is required'
      });
    }

    // Check client limits for basic users
    const userType = req.user.userType || 'basic';
    if (userType === 'basic') {
      const clientCount = await Client.countDocuments({ createdBy: req.user._id });
      if (clientCount >= 3) {
        return res.status(403).json({
          success: false,
          error: 'Client limit reached',
          message: 'Basic users can only create up to 3 clients. Upgrade to Pro for unlimited clients.'
        });
      }
    }

    const client = new Client({
      name: name.trim(),
      email: email?.trim() || '',
      company: company?.trim() || '',
      notes: notes?.trim() || '',
      createdBy: req.user._id
    });

    const savedClient = await client.save();

    res.status(201).json({
      success: true,
      data: savedClient,
      message: 'Client created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating client');
  }
});

router.put('/:id', authenticate, async (req, res) => {
  try {
    const { name, email, company, notes } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Client name is required'
      });
    }

    const client = await Client.findOneAndUpdate(
      { _id: req.params.id, createdBy: req.user._id },
      {
        name: name.trim(),
        email: email?.trim() || '',
        company: company?.trim() || '',
        notes: notes?.trim() || ''
      },
      { new: true }
    );

    if (!client) {
      return res.status(404).json({
        success: false,
        error: 'Client not found'
      });
    }

    res.json({
      success: true,
      data: client,
      message: 'Client updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating client');
  }
});

router.delete('/:id', authenticate, async (req, res) => {
  try {
    const client = await Client.findOneAndDelete({ _id: req.params.id, createdBy: req.user._id });
    if (!client) {
      return res.status(404).json({
        success: false,
        error: 'Client not found'
      });
    }

    res.json({
      success: true,
      message: 'Client deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting client');
  }
});

// Assign projects to client
router.post('/:id/assign-projects', authenticate, async (req, res) => {
  try {
    const { projectIds } = req.body;

    if (!Array.isArray(projectIds)) {
      return res.status(400).json({
        success: false,
        error: 'projectIds must be an array'
      });
    }

    // Verify client exists and belongs to user
    const client = await Client.findOne({ _id: req.params.id, createdBy: req.user._id });
    if (!client) {
      return res.status(404).json({
        success: false,
        error: 'Client not found'
      });
    }

    // Verify all projects exist and belong to user
    const projects = await Project.find({
      _id: { $in: projectIds },
      userId: req.user._id
    });

    if (projects.length !== projectIds.length) {
      return res.status(400).json({
        success: false,
        error: 'Some projects not found or do not belong to you'
      });
    }

    // Update all projects to assign them to this client
    await Project.updateMany(
      { _id: { $in: projectIds } },
      { clientId: req.params.id }
    );

    res.json({
      success: true,
      message: `${projects.length} project(s) assigned to client`,
      assignedProjects: projects.length
    });
  } catch (error) {
    handleError(error, res, 'assigning projects to client');
  }
});

module.exports = router;
