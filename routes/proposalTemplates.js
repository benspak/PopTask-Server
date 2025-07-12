const express = require('express');
const ProposalTemplate = require('../models/ProposalTemplate');
const { authenticate, requireProOrAdmin } = require('../middleware/auth');
const router = express.Router();

// Helper function to handle errors
const handleError = (error, res, operation) => {
  console.error(`Error ${operation}:`, error);

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'Validation Error',
      message: Object.values(error.errors).map(err => err.message).join(', ')
    });
  }

  if (error.code === 11000) {
    return res.status(400).json({
      success: false,
      error: 'Duplicate Error',
      message: 'A template with this title already exists'
    });
  }

  res.status(500).json({
    success: false,
    error: 'Server Error',
    message: `Failed to ${operation}`
  });
};

// Helper function to replace variables in template content
const replaceVariables = (content, variables) => {
  let processedContent = content;

  Object.keys(variables).forEach(key => {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
    processedContent = processedContent.replace(regex, variables[key] || '');
  });

  return processedContent;
};

// GET /api/proposal-templates - Get user's templates
router.get('/', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { category, search, tags, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = { userId: req.user._id, isActive: true };

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim());
      query.tags = { $in: tagArray };
    }

    const templates = await ProposalTemplate.find(query)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ProposalTemplate.countDocuments(query);

    res.json({
      success: true,
      data: templates,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetch templates');
  }
});

// GET /api/proposal-templates/public - Get public templates
router.get('/public', async (req, res) => {
  try {
    const { category, search, tags, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let query = { isPublic: true, isActive: true };

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    if (tags) {
      const tagArray = tags.split(',').map(tag => tag.trim());
      query.tags = { $in: tagArray };
    }

    const templates = await ProposalTemplate.find(query)
      .sort({ usageCount: -1, updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ProposalTemplate.countDocuments(query);

    res.json({
      success: true,
      data: templates.map(template => template.toPublicJSON()),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    handleError(error, res, 'fetch public templates');
  }
});

// GET /api/proposal-templates/categories - Get available categories
router.get('/categories', async (req, res) => {
  try {
    const categories = [
      { value: 'web-development', label: 'Web Development' },
      { value: 'mobile-development', label: 'Mobile Development' },
      { value: 'design', label: 'Design' },
      { value: 'consulting', label: 'Consulting' },
      { value: 'marketing', label: 'Marketing' },
      { value: 'maintenance', label: 'Maintenance' },
      { value: 'other', label: 'Other' }
    ];

    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    handleError(error, res, 'fetch categories');
  }
});

// GET /api/proposal-templates/:id - Get specific template
router.get('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const template = await ProposalTemplate.findOne({
      _id: req.params.id,
      $or: [
        { userId: req.user._id },
        { isPublic: true }
      ],
      isActive: true
    });

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    res.json({
      success: true,
      data: template
    });
  } catch (error) {
    handleError(error, res, 'fetch template');
  }
});

// POST /api/proposal-templates - Create new template
router.post('/', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { title, description, category, content, variables, isPublic, tags, estimatedValue, estimatedHours } = req.body;

    if (!title || !content) {
      return res.status(400).json({
        success: false,
        error: 'Title and content are required'
      });
    }

    const template = new ProposalTemplate({
      userId: req.user._id,
      title: title.trim(),
      description: description?.trim() || '',
      category: category || 'other',
      content: content.trim(),
      variables: variables || [],
      isPublic: isPublic || false,
      tags: tags || [],
      estimatedValue: estimatedValue || 0,
      estimatedHours: estimatedHours || 0
    });

    const savedTemplate = await template.save();

    res.status(201).json({
      success: true,
      data: savedTemplate,
      message: 'Template created successfully'
    });
  } catch (error) {
    handleError(error, res, 'create template');
  }
});

// PUT /api/proposal-templates/:id - Update template
router.put('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { title, description, category, content, variables, isPublic, tags, estimatedValue, estimatedHours } = req.body;

    const template = await ProposalTemplate.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isActive: true
    });

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    const updates = {};
    if (title !== undefined) updates.title = title.trim();
    if (description !== undefined) updates.description = description.trim();
    if (category !== undefined) updates.category = category;
    if (content !== undefined) updates.content = content.trim();
    if (variables !== undefined) updates.variables = variables;
    if (isPublic !== undefined) updates.isPublic = isPublic;
    if (tags !== undefined) updates.tags = tags;
    if (estimatedValue !== undefined) updates.estimatedValue = estimatedValue;
    if (estimatedHours !== undefined) updates.estimatedHours = estimatedHours;

    const updatedTemplate = await ProposalTemplate.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      data: updatedTemplate,
      message: 'Template updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'update template');
  }
});

// DELETE /api/proposal-templates/:id - Delete template
router.delete('/:id', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const template = await ProposalTemplate.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isActive: true
    });

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    // Soft delete by setting isActive to false
    template.isActive = false;
    await template.save();

    res.json({
      success: true,
      message: 'Template deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'delete template');
  }
});

// POST /api/proposal-templates/:id/generate - Generate proposal from template
router.post('/:id/generate', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const { variables } = req.body;

    const template = await ProposalTemplate.findOne({
      _id: req.params.id,
      $or: [
        { userId: req.user._id },
        { isPublic: true }
      ],
      isActive: true
    });

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    // Validate required variables
    const requiredVariables = template.variables.filter(v => v.required);
    const missingVariables = requiredVariables.filter(v => !variables || !variables[v.name]);

    if (missingVariables.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Missing required variables',
        message: `Missing required variables: ${missingVariables.map(v => v.name).join(', ')}`
      });
    }

    // Replace variables in content
    const generatedContent = replaceVariables(template.content, variables || {});

    // Increment usage count if user owns the template
    if (template.userId.toString() === req.user._id.toString()) {
      await template.incrementUsage();
    }

    res.json({
      success: true,
      data: {
        title: template.title,
        content: generatedContent,
        variables: template.variables,
        estimatedValue: template.estimatedValue,
        estimatedHours: template.estimatedHours
      }
    });
  } catch (error) {
    handleError(error, res, 'generate proposal');
  }
});

// POST /api/proposal-templates/:id/duplicate - Duplicate template
router.post('/:id/duplicate', authenticate, requireProOrAdmin, async (req, res) => {
  try {
    const template = await ProposalTemplate.findOne({
      _id: req.params.id,
      $or: [
        { userId: req.user._id },
        { isPublic: true }
      ],
      isActive: true
    });

    if (!template) {
      return res.status(404).json({
        success: false,
        error: 'Template not found'
      });
    }

    const duplicatedTemplate = new ProposalTemplate({
      userId: req.user._id,
      title: `${template.title} (Copy)`,
      description: template.description,
      category: template.category,
      content: template.content,
      variables: template.variables,
      isPublic: false, // Always private when duplicated
      tags: template.tags,
      estimatedValue: template.estimatedValue,
      estimatedHours: template.estimatedHours
    });

    const savedTemplate = await duplicatedTemplate.save();

    res.status(201).json({
      success: true,
      data: savedTemplate,
      message: 'Template duplicated successfully'
    });
  } catch (error) {
    handleError(error, res, 'duplicate template');
  }
});

module.exports = router;
