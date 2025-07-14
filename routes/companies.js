const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const Company = require('../models/Company');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const { sendCompanyVerificationEmail } = require('../services/emailService');
const { validateCompanyEmail } = require('../utils/domainValidation');

// Error handling helper
const handleError = (error, res, operation) => {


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
      error: 'Company name already exists for this user'
    });
  }

  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
};

// Validation middleware
const validateCompany = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Company name is required and must be between 1 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description cannot exceed 500 characters'),
  body('website')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        // Only validate if it's not empty
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('Website must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('Website must be a valid URL'),
  body('industry')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Industry cannot exceed 50 characters'),
  body('size')
    .optional()
    .isIn(['1-10', '11-50', '51-200', '201-500', '500+'])
    .withMessage('Size must be one of: 1-10, 11-50, 51-200, 201-500, 500+'),
  body('founded')
    .optional()
    .isInt({ min: 1800, max: new Date().getFullYear() })
    .withMessage('Founded year must be between 1800 and current year'),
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
  body('contact.email')
    .optional()
    .custom((value, { req }) => {
      if (!value || value.trim() === '') {
        return true; // Allow empty email
      }

      const website = req.body.website || '';
      const validation = validateCompanyEmail(value, website);

      if (!validation.isValid) {
        throw new Error(validation.message);
      }

      return true;
    })
    .withMessage('Contact email validation failed'),
  body('contact.phone')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Phone number cannot exceed 20 characters'),
  body('social.linkedin')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('LinkedIn must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('LinkedIn must be a valid URL'),
  body('social.twitter')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('Twitter must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('Twitter must be a valid URL'),
  body('social.facebook')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('Facebook must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('Facebook must be a valid URL'),
  body('social.github')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('GitHub must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('GitHub must be a valid URL'),
  body('social.x')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('X (Twitter) must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('X (Twitter) must be a valid URL'),
  body('social.instagram')
    .optional()
    .custom((value) => {
      if (value && value.trim() !== '') {
        try {
          new URL(value);
          return true;
        } catch {
          throw new Error('Instagram must be a valid URL');
        }
      }
      return true;
    })
    .withMessage('Instagram must be a valid URL'),
  body('logo')
    .optional()
    .custom((value) => {
      // Allow any value for now to debug
      return true;
    })
    .withMessage('Logo must be a valid object structure')
];

// GET /api/companies - Get all companies for the authenticated user + all verified companies
router.get('/', authenticate, async (req, res) => {
  try {
    const { page = 1, limit = 10, search, industry, size, includeVerified = 'true' } = req.query;

    // Build query for user's own companies
    const userQuery = { createdBy: req.user._id };

    // Add search filter
    if (search) {
      userQuery.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { industry: { $regex: search, $options: 'i' } }
      ];
    }

    // Add industry filter
    if (industry) {
      userQuery.industry = industry;
    }

    // Add size filter
    if (size) {
      userQuery.size = size;
    }



    let companies = [];
    let total = 0;

    if (includeVerified === 'true') {
      // Get user's companies + all verified companies
      const verifiedQuery = {
        isVerified: true,
        isActive: true,
        createdBy: { $ne: req.user._id } // Exclude user's own companies to avoid duplicates
      };

      // Apply same filters to verified companies
      if (search) {
        verifiedQuery.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { industry: { $regex: search, $options: 'i' } }
        ];
      }
      if (industry) verifiedQuery.industry = industry;
      if (size) verifiedQuery.size = size;

      // Only include verified companies when includeVerified is true
      if (includeVerified !== 'true') {
        verifiedQuery.createdBy = { $ne: req.user._id }; // This ensures we don't get any verified companies
      }

      const skip = (parseInt(page) - 1) * parseInt(limit);

      // Combine user's companies and verified companies
      const [userCompanies, verifiedCompanies] = await Promise.all([
        Company.find(userQuery).sort({ createdAt: -1 }),
        Company.find(verifiedQuery).sort({ verifiedAt: -1 })
      ]);

      // Combine and sort by relevance (user's companies first, then verified)
      companies = [...userCompanies, ...verifiedCompanies];

      // Apply pagination to combined results
      const startIndex = skip;
      const endIndex = startIndex + parseInt(limit);
      companies = companies.slice(startIndex, endIndex);

      total = userCompanies.length + verifiedCompanies.length;
    } else {
      // Original behavior - only user's companies
      const skip = (parseInt(page) - 1) * parseInt(limit);

      companies = await Company.find(userQuery)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .populate('verifiedBy', 'firstName lastName displayName');

      total = await Company.countDocuments(userQuery);
    }

    // Populate verifiedBy for all companies
    companies = await Company.populate(companies, {
      path: 'verifiedBy',
      select: 'firstName lastName displayName'
    });

    res.json({
      success: true,
      data: companies,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching companies');
  }
});

// GET /api/companies/verified - Get all verified companies (public)
router.get('/verified', async (req, res) => {
  try {
    const { page = 1, limit = 20, search, industry, country } = req.query;

    const query = { isVerified: true, isActive: true };

    // Add search filter
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { industry: { $regex: search, $options: 'i' } }
      ];
    }

    // Add industry filter
    if (industry) {
      query.industry = industry;
    }

    // Add country filter
    if (country) {
      query['location.country'] = { $regex: country, $options: 'i' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const companies = await Company.find(query)
      .select('-verificationToken -verificationExpires')
      .sort({ verifiedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('verifiedBy', 'firstName lastName displayName');

    const total = await Company.countDocuments(query);

    res.json({
      success: true,
      data: companies,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching verified companies');
  }
});

// GET /api/companies/verify/:token - Verify company by token
router.get('/verify/:token', async (req, res) => {
  try {
    const company = await Company.findByVerificationToken(req.params.token);

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Invalid or expired verification token'
      });
    }

    // Mark company as verified
    company.verify(null); // No specific user for email verification
    await company.save();

    res.json({
      success: true,
      data: company,
      message: 'Company verified successfully'
    });
  } catch (error) {
    handleError(error, res, 'verifying company');
  }
});

// GET /api/companies/public/:slug/:token - Get public company details by slug and token
router.get('/public/:slug/:token', async (req, res) => {
  try {
    const company = await Company.findByPublicToken(req.params.token)
      .populate('verifiedBy', 'firstName lastName displayName');

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found or not publicly available'
      });
    }

    // Verify the slug matches the company name
    const expectedSlug = company.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (req.params.slug !== expectedSlug) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    // Increment view count
    company.viewCount += 1;
    company.lastViewedAt = new Date();
    await company.save();

    res.json({
      success: true,
      data: company
    });
  } catch (error) {
    handleError(error, res, 'fetching public company');
  }
});

// GET /api/companies/:id - Get a specific company
router.get('/:id', authenticate, async (req, res) => {
  try {
    const company = await Company.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    }).populate('verifiedBy', 'firstName lastName displayName');

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    // Increment view count
    company.viewCount += 1;
    company.lastViewedAt = new Date();
    await company.save();

    res.json({
      success: true,
      data: company
    });
  } catch (error) {
    handleError(error, res, 'fetching company');
  }
});

// POST /api/companies - Create a new company
router.post('/', authenticate, validateCompany, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {

      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: errors.array().map(err => err.msg)
      });
    }

    const { name, description, website, industry, size, founded, location, contact, social, logo } = req.body;

    // Debug logging

    // Check company limits for basic users
    const userType = req.user.userType || 'basic';
    if (userType === 'basic') {
      const companyCount = await Company.countDocuments({ createdBy: req.user._id });
      if (companyCount >= 5) {
        return res.status(403).json({
          success: false,
          error: 'Company limit reached',
          message: 'Basic users can only create up to 5 companies. Upgrade to Pro for unlimited companies.'
        });
      }
    }

    const company = new Company({
      name: name.trim(),
      description: description?.trim() || '',
      website: website?.trim() || '',
      industry: industry?.trim() || '',
      size: size || '1-10',
      founded: founded || null,
      location: {
        city: location?.city?.trim() || '',
        state: location?.state?.trim() || '',
        country: location?.country?.trim() || ''
      },
      contact: {
        email: contact?.email?.trim() || '',
        phone: contact?.phone?.trim() || ''
      },
      social: {
        linkedin: social?.linkedin?.trim() || '',
        twitter: social?.twitter?.trim() || '',
        facebook: social?.facebook?.trim() || '',
        github: social?.github?.trim() || '',
        x: social?.x?.trim() || '',
        instagram: social?.instagram?.trim() || ''
      },
      logo: logo || {
        dataUrl: '',
        filename: '',
        originalName: '',
        mimetype: '',
        size: 0
      },
      createdBy: req.user._id
    });

    const savedCompany = await company.save();

    res.status(201).json({
      success: true,
      data: savedCompany,
      message: 'Company created successfully'
    });
      } catch (error) {
    handleError(error, res, 'creating company');
  }
});

// PUT /api/companies/:id - Update a company
router.put('/:id', authenticate, validateCompany, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: errors.array().map(err => err.msg)
      });
    }

    const company = await Company.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    const { name, description, website, industry, size, founded, location, contact, social, logo } = req.body;

    // Update fields
    if (name !== undefined) company.name = name.trim();
    if (description !== undefined) company.description = description.trim();
    if (website !== undefined) company.website = website.trim();
    if (industry !== undefined) company.industry = industry.trim();
    if (size !== undefined) company.size = size;
    if (founded !== undefined) company.founded = founded;
    if (location !== undefined) {
      company.location = {
        city: location.city?.trim() || '',
        state: location.state?.trim() || '',
        country: location.country?.trim() || ''
      };
    }
    if (contact !== undefined) {
      company.contact = {
        email: contact.email?.trim() || '',
        phone: contact.phone?.trim() || ''
      };
    }
    if (social !== undefined) {
      company.social = {
        linkedin: social.linkedin?.trim() || '',
        twitter: social.twitter?.trim() || '',
        facebook: social.facebook?.trim() || '',
        github: social.github?.trim() || '',
        x: social.x?.trim() || '',
        instagram: social.instagram?.trim() || ''
      };
    }
    if (logo !== undefined) company.logo = logo;

    const updatedCompany = await company.save();

    res.json({
      success: true,
      data: updatedCompany,
      message: 'Company updated successfully'
    });
  } catch (error) {
    handleError(error, res, 'updating company');
  }
});

// DELETE /api/companies/:id - Delete a company
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const company = await Company.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    await Company.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Company deleted successfully'
    });
  } catch (error) {
    handleError(error, res, 'deleting company');
  }
});

// POST /api/companies/:id/request-verification - Request company verification
router.post('/:id/request-verification', authenticate, async (req, res) => {
  try {
    const company = await Company.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    if (company.isVerified) {
      return res.status(400).json({
        success: false,
        error: 'Company is already verified'
      });
    }

    if (!company.contact.email) {
      return res.status(400).json({
        success: false,
        error: 'Company must have a contact email to request verification'
      });
    }

    // Generate verification token
    const verificationToken = company.generateVerificationToken();
    await company.save();

    // Create verification URL
    const verificationUrl = `${process.env.FRONTEND_URL}/verify-company/${verificationToken}`;

    // Send verification email
    await sendCompanyVerificationEmail(company, verificationUrl);

    res.json({
      success: true,
      message: 'Verification email sent successfully'
    });
  } catch (error) {
    handleError(error, res, 'requesting company verification');
  }
});

// POST /api/companies/:id/generate-public-link - Generate public link for company
router.post('/:id/generate-public-link', authenticate, async (req, res) => {
  try {
    const company = await Company.findOne({
      _id: req.params.id,
      createdBy: req.user._id
    });

    if (!company) {
      return res.status(404).json({
        success: false,
        error: 'Company not found'
      });
    }

    if (!company.isVerified) {
      return res.status(400).json({
        success: false,
        error: 'Company must be verified to generate a public link'
      });
    }

    // Generate public token if it doesn't exist
    if (!company.publicToken) {
      company.generatePublicToken();
      await company.save();
    }

    const companySlug = company.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    const publicUrl = `${process.env.FRONTEND_URL}/company/${companySlug}/${company.publicToken}`;

    res.json({
      success: true,
      data: {
        publicUrl,
        publicToken: company.publicToken
      },
      message: 'Public link generated successfully'
    });
  } catch (error) {
    handleError(error, res, 'generating public link');
  }
});

// GET /api/companies/stats - Get company statistics
router.get('/stats', authenticate, async (req, res) => {
  try {
    const totalCompanies = await Company.countDocuments({ createdBy: req.user._id });
    const verifiedCompanies = await Company.countDocuments({
      createdBy: req.user._id,
      isVerified: true
    });
    const activeCompanies = await Company.countDocuments({
      createdBy: req.user._id,
      isActive: true
    });

    // Get industry distribution
    const industryStats = await Company.aggregate([
      { $match: { createdBy: req.user._id } },
      { $group: { _id: '$industry', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Get size distribution
    const sizeStats = await Company.aggregate([
      { $match: { createdBy: req.user._id } },
      { $group: { _id: '$size', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      success: true,
      data: {
        total: totalCompanies,
        verified: verifiedCompanies,
        active: activeCompanies,
        industryDistribution: industryStats,
        sizeDistribution: sizeStats
      }
    });
  } catch (error) {
    handleError(error, res, 'fetching company statistics');
  }
});

module.exports = router;
