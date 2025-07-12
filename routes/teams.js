const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const User = require('../models/User');
const Project = require('../models/Project');
const { authenticate, requireProOrAdmin } = require('../middleware/auth');

// Helper function to handle errors consistently
const handleError = (error, res, operation) => {
  console.error(`Error ${operation}:`, error);
  res.status(500).json({
    success: false,
    error: 'Server error',
    message: `Failed to ${operation}. Please try again.`
  });
};

// Get team limits information
router.get('/limits', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const userType = req.user.userType || 'basic';
    const teamLimits = {
      basic: 0,
      pro: 5,
      admin: Infinity
    };

    const limit = teamLimits[userType];
    const teamCount = await Team.countDocuments({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    });

    res.json({
      success: true,
      data: {
        current: teamCount,
        limit: limit,
        unlimited: limit === Infinity,
        userType: userType,
        remaining: limit === Infinity ? null : Math.max(0, limit - teamCount)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching team limits');
  }
});

// Get all teams user is part of (owned or member)
router.get('/', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const teams = await Team.find({
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    }).populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: teams
    });
  } catch (error) {
    handleError(error, res, 'fetching teams');
  }
});

// Get specific team
router.get('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id }
      ]
    }).populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found'
      });
    }

    res.json({
      success: true,
      data: team
    });
  } catch (error) {
    handleError(error, res, 'fetching team');
  }
});

// Create new team
router.post('/', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { name, description, members } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Team name is required'
      });
    }

    // Only Pro and Admin users can create teams
    const userType = req.user.userType || 'basic';
    if (userType === 'basic') {
      return res.status(403).json({
        success: false,
        error: 'Pro access required',
        message: 'Team creation is only available to Pro users. Upgrade to Pro to create teams.'
      });
    }

    // Validate and process members
    const processedMembers = [];
    if (members && Array.isArray(members)) {
      for (const member of members) {
        if (member.email) {
          const user = await User.findOne({ email: member.email.toLowerCase() });
          if (user) {
            processedMembers.push({
              user: user._id,
              role: member.role || 'member'
            });
          }
        }
      }
    }

    const team = new Team({
      name: name.trim(),
      description: description?.trim() || '',
      owner: req.user._id,
      members: processedMembers
    });

    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email');

    res.status(201).json({
      success: true,
      data: populatedTeam,
      message: 'Team created successfully'
    });
  } catch (error) {
    handleError(error, res, 'creating team');
  }
});

// Update team
router.put('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { name, description, settings } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'Team name is required'
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': 'admin' }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to edit'
      });
    }

    const updateData = {
      name: name.trim(),
      description: description?.trim() || ''
    };

    if (settings) {
      updateData.settings = { ...team.settings, ...settings };
    }

    const updatedTeam = await Team.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true }
    ).populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: updatedTeam,
      message: 'Team updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating team');
  }
});

// Delete team
router.delete('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const team = await Team.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to delete'
      });
    }

    await Team.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Team deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting team');
  }
});

// Add member to team
router.post('/:id/members', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { email, role = 'member' } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: 'Email is required'
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': 'admin' }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to add members'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    // Check if user is already a member
    if (team.isMember(user._id)) {
      return res.status(400).json({
        success: false,
        error: 'User is already a member of this team'
      });
    }

    team.members.push({
      user: user._id,
      role: role
    });

    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: populatedTeam,
      message: 'Member added successfully'
    });
  } catch (error) {
    handleError(error, res, 'adding member');
  }
});

// Remove member from team
router.delete('/:id/members/:userId', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': 'admin' }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to remove members'
      });
    }

    // Cannot remove owner
    if (team.owner.toString() === req.params.userId) {
      return res.status(400).json({
        success: false,
        error: 'Cannot remove team owner'
      });
    }

    team.members = team.members.filter(
      member => member.user.toString() !== req.params.userId
    );

    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: populatedTeam,
      message: 'Member removed successfully'
    });
  } catch (error) {
    handleError(error, res, 'removing member');
  }
});

// Update member role
router.put('/:id/members/:userId/role', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { role } = req.body;

    if (!role || !['admin', 'member', 'viewer'].includes(role)) {
      return res.status(400).json({
        success: false,
        error: 'Valid role is required (admin, member, viewer)'
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': 'admin' }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to update roles'
      });
    }

    const member = team.members.find(
      member => member.user.toString() === req.params.userId
    );

    if (!member) {
      return res.status(404).json({
        success: false,
        error: 'Member not found'
      });
    }

    member.role = role;

    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: populatedTeam,
      message: 'Member role updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating member role');
  }
});

// Add project to team
router.post('/:id/projects', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { projectId } = req.body;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: 'Project ID is required'
      });
    }

    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': { $in: ['admin', 'member'] } }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to add projects'
      });
    }

    const project = await Project.findOne({
      _id: projectId,
      userId: req.user._id
    });

    if (!project) {
      return res.status(404).json({
        success: false,
        error: 'Project not found'
      });
    }

    if (team.projects.includes(projectId)) {
      return res.status(400).json({
        success: false,
        error: 'Project is already in this team'
      });
    }

    team.projects.push(projectId);
    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: populatedTeam,
      message: 'Project added to team successfully'
    });
  } catch (error) {
    handleError(error, res, 'adding project to team');
  }
});

// Remove project from team
router.delete('/:id/projects/:projectId', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const team = await Team.findOne({
      _id: req.params.id,
      $or: [
        { owner: req.user._id },
        { 'members.user': req.user._id, 'members.role': { $in: ['admin', 'member'] } }
      ]
    });

    if (!team) {
      return res.status(404).json({
        success: false,
        error: 'Team not found or you do not have permission to remove projects'
      });
    }

    team.projects = team.projects.filter(
      projectId => projectId.toString() !== req.params.projectId
    );

    const savedTeam = await team.save();
    const populatedTeam = await Team.findById(savedTeam._id)
      .populate('owner', 'firstName lastName username email')
      .populate('members.user', 'firstName lastName username email')
      .populate('projects', 'name description');

    res.json({
      success: true,
      data: populatedTeam,
      message: 'Project removed from team successfully'
    });
  } catch (error) {
    handleError(error, res, 'removing project from team');
  }
});

module.exports = router;
