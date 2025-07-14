const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Job = require('../models/Job');
const Company = require('../models/Company');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');

// Error handling helper
const handleError = (error, res, operation) => {
  console.error(`Error in ${operation}:`, error);

  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: 'Validation error',
      details: Object.values(error.errors).map(err => err.message)
    });
  }

  if (error.code === 11000) {
    return res.status(400).json({
      success: false,
      error: 'Job with this title already exists for this company'
    });
  }

  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
};

// Validation middleware
const validateJob = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Job title is required and must be between 1 and 100 characters'),
  body('description')
    .trim()
    .isLength({ min: 1, max: 5000 })
    .withMessage('Job description is required and must be between 1 and 5000 characters'),
  body('requirements')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Requirements cannot exceed 2000 characters'),
  body('responsibilities')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Responsibilities cannot exceed 2000 characters'),
  body('companyId')
    .isMongoId()
    .withMessage('Valid company ID is required'),
  body('location.type')
    .optional()
    .isIn(['remote', 'onsite', 'hybrid'])
    .withMessage('Location type must be remote, onsite, or hybrid'),
  body('location.city')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('City cannot exceed 50 characters'),
  body('location.state')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('State cannot exceed 50 characters'),
  body('location.country')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Country cannot exceed 50 characters'),
  body('salary.min')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Minimum salary must be a positive number'),
  body('salary.max')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Maximum salary must be a positive number'),
  body('salary.currency')
    .optional()
    .isIn(['USD', 'EUR', 'GBP', 'CAD', 'AUD'])
    .withMessage('Currency must be USD, EUR, GBP, CAD, or AUD'),
  body('salary.period')
    .optional()
    .isIn(['hourly', 'daily', 'weekly', 'monthly', 'yearly'])
    .withMessage('Salary period must be hourly, daily, weekly, monthly, or yearly'),
  body('type')
    .optional()
    .isIn(['full-time', 'part-time', 'contract', 'internship', 'freelance'])
    .withMessage('Job type must be full-time, part-time, contract, internship, or freelance'),
  body('level')
    .optional()
    .isIn(['entry', 'junior', 'mid', 'senior', 'lead', 'executive'])
    .withMessage('Job level must be entry, junior, mid, senior, lead, or executive'),
  body('category')
    .optional()
    .isIn([
      'engineering', 'design', 'marketing', 'sales', 'product',
      'operations', 'finance', 'hr', 'legal', 'customer-support',
      'data-science', 'devops', 'qa', 'content', 'other'
    ])
    .withMessage('Invalid job category'),
  body('skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),
  body('skills.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Each skill must be between 1 and 50 characters'),
  body('benefits')
    .optional()
    .isArray()
    .withMessage('Benefits must be an array'),
  body('benefits.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Each benefit must be between 1 and 100 characters'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('tags.*')
    .optional()
    .trim()
    .isLength({ min: 1, max: 30 })
    .withMessage('Each tag must be between 1 and 30 characters'),
  body('applicationSettings.allowEmailApplications')
    .optional()
    .isBoolean()
    .withMessage('Allow email applications must be a boolean'),
  body('applicationSettings.applicationEmail')
    .optional()
    .isEmail()
    .withMessage('Application email must be a valid email address'),
  body('applicationSettings.requireCoverLetter')
    .optional()
    .isBoolean()
    .withMessage('Require cover letter must be a boolean'),
  body('applicationSettings.requirePortfolio')
    .optional()
    .isBoolean()
    .withMessage('Require portfolio must be a boolean'),
  body('applicationSettings.maxApplications')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Maximum applications must be at least 1'),
  body('expiresAt')
    .optional()
    .isISO8601()
    .withMessage('Expiration date must be a valid date')
];

// Middleware to check if user is pro member
const requireProMember = async (req, res, next) => {
  try {
    if (req.user.userType !== 'pro' && req.user.userType !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Pro membership required to post jobs'
      });
    }
    next();
  } catch (error) {
    handleError(error, res, 'pro member check');
  }
};

// GET /api/jobs - Get all jobs for the authenticated user
router.get('/', authenticate, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      type,
      level,
      locationType,
      status,
      companyId
    } = req.query;

    const query = { createdBy: req.user._id };

    // Add filters
    if (search) {
      query.$text = { $search: search };
    }
    if (category) {
      query.category = category;
    }
    if (type) {
      query.type = type;
    }
    if (level) {
      query.level = level;
    }
    if (locationType) {
      query['location.type'] = locationType;
    }
    if (status) {
      query.status = status;
    }
    if (companyId) {
      query.companyId = companyId;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const jobs = await Job.find(query)
      .populate('companyId', 'name logo')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Job.countDocuments(query);

    res.json({
      success: true,
      data: jobs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    handleError(error, res, 'get jobs');
  }
});

// GET /api/jobs/public - Get all published jobs (public endpoint)
router.get('/public', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      type,
      level,
      locationType,
      companyId
    } = req.query;

    const query = {
      isActive: true,
      status: 'published',
      $or: [
        { expiresAt: null },
        { expiresAt: { $gt: new Date() } }
      ]
    };

    // Add filters
    if (search) {
      query.$text = { $search: search };
    }
    if (category) {
      query.category = category;
    }
    if (type) {
      query.type = type;
    }
    if (level) {
      query.level = level;
    }
    if (locationType) {
      query['location.type'] = locationType;
    }
    if (companyId) {
      query.companyId = companyId;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const jobs = await Job.find(query)
      .populate('companyId', 'name logo description industry')
      .sort({ publishedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Job.countDocuments(query);

    res.json({
      success: true,
      data: jobs.map(job => job.toPublicJSON()),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    handleError(error, res, 'get public jobs');
  }
});

// GET /api/jobs/:id - Get a specific job
router.get('/:id', authenticate, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('companyId', 'name logo description industry')
      .populate('createdBy', 'displayName username');

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check if user owns this job or is admin
    if (job.createdBy.toString() !== req.user._id.toString() && req.user.userType !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: job
    });
  } catch (error) {
    handleError(error, res, 'get job');
  }
});

// GET /api/jobs/public/:slug - Get a public job by slug
router.get('/public/:slug', async (req, res) => {
  try {
    const job = await Job.findBySlug(req.params.slug)
      .populate('companyId', 'name logo description industry website');

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Increment view count
    job.viewCount += 1;
    job.lastViewedAt = new Date();
    await job.save();

    res.json({
      success: true,
      data: job.toPublicJSON()
    });
  } catch (error) {
    handleError(error, res, 'get public job');
  }
});

// POST /api/jobs - Create a new job
router.post('/', authenticate, requireProMember, validateJob, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    // Verify company exists and user has access
    const company = await Company.findById(req.body.companyId);
    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    if (company.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'You can only post jobs for your own companies'
      });
    }

    const job = new Job({
      ...req.body,
      createdBy: req.user._id
    });

    await job.save();

    const populatedJob = await Job.findById(job._id)
      .populate('companyId', 'name logo');

    res.status(201).json({
      success: true,
      data: populatedJob
    });
  } catch (error) {
    handleError(error, res, 'create job');
  }
});

// PUT /api/jobs/:id - Update a job
router.put('/:id', authenticate, requireProMember, validateJob, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check ownership
    if (job.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Verify company exists and user has access
    if (req.body.companyId) {
      const company = await Company.findById(req.body.companyId);
      if (!company) {
        return res.status(404).json({
          success: false,
          error: 'Company not found'
        });
      }

      if (company.createdBy.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          error: 'You can only post jobs for your own companies'
        });
      }
    }

    Object.assign(job, req.body);
    await job.save();

    const updatedJob = await Job.findById(job._id)
      .populate('companyId', 'name logo');

    res.json({
      success: true,
      data: updatedJob
    });
  } catch (error) {
    handleError(error, res, 'update job');
  }
});

// PATCH /api/jobs/:id/status - Update job status
router.patch('/:id/status', authenticate, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['draft', 'published', 'paused', 'closed', 'archived'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid status'
      });
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check ownership
    if (job.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    job.status = status;

    if (status === 'published' && !job.publishedAt) {
      job.publishedAt = new Date();
    }

    await job.save();

    res.json({
      success: true,
      data: job
    });
  } catch (error) {
    handleError(error, res, 'update job status');
  }
});

// DELETE /api/jobs/:id - Delete a job
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check ownership
    if (job.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    await Job.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Job deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'delete job');
  }
});

// POST /api/jobs/:id/apply - Apply for a job (public endpoint)
router.post('/:id/apply', async (req, res) => {
  try {
    const { name, email, phone, coverLetter, portfolio } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        error: 'Name and email are required'
      });
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    if (job.status !== 'published' || !job.isActive) {
      return res.status(400).json({
        success: false,
        error: 'This job is not accepting applications'
      });
    }

    if (job.expiresAt && job.expiresAt < new Date()) {
      return res.status(400).json({
        success: false,
        error: 'This job posting has expired'
      });
    }

    if (job.applications.length >= job.applicationSettings.maxApplications) {
      return res.status(400).json({
        success: false,
        error: 'Maximum number of applications reached'
      });
    }

    // Check if already applied
    const alreadyApplied = job.applications.some(app =>
      app.applicant.email.toLowerCase() === email.toLowerCase()
    );

    if (alreadyApplied) {
      return res.status(400).json({
        success: false,
        error: 'You have already applied for this position'
      });
    }

    // Add application
    job.applications.push({
      applicant: {
        name,
        email: email.toLowerCase(),
        phone,
        coverLetter,
        portfolio
      }
    });

    job.applicationCount = job.applications.length;
    await job.save();

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully'
    });
  } catch (error) {
    handleError(error, res, 'apply for job');
  }
});

// GET /api/jobs/:id/applications - Get job applications (for job owner)
router.get('/:id/applications', authenticate, async (req, res) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check ownership
    if (job.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: job.applications
    });
  } catch (error) {
    handleError(error, res, 'get applications');
  }
});

// PATCH /api/jobs/:id/applications/:applicationId - Update application status
router.patch('/:id/applications/:applicationId', authenticate, async (req, res) => {
  try {
    const { status, notes } = req.body;

    if (!['new', 'reviewed', 'shortlisted', 'interviewed', 'hired', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid status'
      });
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Check ownership
    if (job.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    const application = job.applications.id(req.params.applicationId);
    if (!application) {
      return res.status(404).json({
        success: false,
        error: 'Application not found'
      });
    }

    application.applicant.status = status;
    if (notes) {
      application.applicant.notes = notes;
    }

    await job.save();

    res.json({
      success: true,
      data: application
    });
  } catch (error) {
    handleError(error, res, 'update application status');
  }
});

module.exports = router;
