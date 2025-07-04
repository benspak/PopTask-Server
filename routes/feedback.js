const express = require('express');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const { sendFeedbackEmail } = require('../services/emailService');

const router = express.Router();

// Rate limiting for feedback endpoint (5 requests per hour per IP)
const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // limit each IP to 5 requests per windowMs
  message: {
    error: 'Rate limit exceeded',
    message: 'Too many feedback submissions. Please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation middleware
const validateFeedback = [
  body('subject')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Subject must be between 1 and 200 characters'),
  body('body')
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Message must be between 10 and 5000 characters'),
];

// POST /api/feedback - Send feedback email
router.post('/', feedbackLimiter, validateFeedback, async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Invalid feedback data',
        details: errors.array()
      });
    }

    const { subject, body } = req.body;

    // Send feedback email
    await sendFeedbackEmail({
      subject: subject.trim(),
      body: body.trim(),
      userAgent: req.get('User-Agent'),
      ipAddress: req.ip,
      timestamp: new Date().toISOString()
    });

    res.status(200).json({
      success: true,
      message: 'Feedback sent successfully'
    });

  } catch (error) {
    console.error('Feedback submission error:', error);
    res.status(500).json({
      error: 'Server Error',
      message: 'Failed to send feedback. Please try again later.'
    });
  }
});

module.exports = router;
