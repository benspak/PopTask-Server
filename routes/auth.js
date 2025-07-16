const express = require('express');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const {
  generateToken,
  generateRefreshToken,
  authenticate,
  requireAdmin,
  requireEmailVerification,
  authRateLimit
} = require('../middleware/auth');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const passport = require('passport');

const router = express.Router();

// Rate limiting for auth endpoints
const authLimiter = rateLimit(authRateLimit);

// Validation middleware
const validateRegistration = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .isLength({ min: 12 })
    .withMessage('Password must be at least 12 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one special character'),
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters'),
  body('displayName')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Display name must be between 1 and 100 characters'),
  body('username')
    .trim()
    .isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-30 characters and contain only letters, numbers, underscores, and hyphens')
];

const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

const validateProfileUpdate = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters'),
  body('displayName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Display name must be between 1 and 100 characters'),
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 30 })
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Username must be 3-30 characters and contain only letters, numbers, underscores, and hyphens'),
  body('biography')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Biography cannot exceed 500 characters')
];

const validatePasswordChange = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 12 })
    .withMessage('New password must be at least 12 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?])/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, and one special character')
];

// Helper function to handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'Please check your input data',
      details: errors.array()
    });
  }
  next();
};

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post('/register', authLimiter, validateRegistration, handleValidationErrors, async (req, res) => {
  try {
    const { email, password, firstName, lastName, displayName, username } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }]
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'User already exists',
        message: existingUser.email === email.toLowerCase()
          ? 'An account with this email already exists'
          : 'This username is already taken'
      });
    }

    // Create new user
    const user = new User({
      email,
      password,
      firstName,
      lastName,
      displayName,
      username: username.toLowerCase()
    });

    await user.save();

    // Generate verification URL
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-email?token=${user.emailVerificationToken}`;

    // Send verification email
    try {
      await sendVerificationEmail(user, verificationUrl);
    } catch (emailError) {
              // Failed to send verification email
      // Don't fail registration if email fails
    }

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    res.status(201).json({
      message: 'User registered successfully. Please check your email to verify your account.',
      user: user.toPublicJSON(),
      token,
      refreshToken
    });

  } catch (error) {
    res.status(500).json({
      error: 'Registration failed',
      message: 'Failed to create user account'
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', authLimiter, validateLogin, handleValidationErrors, async (req, res) => {
  try {
    const { email, password } = req.body;
    // Login attempt logged

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      // User not found
      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Check if account is locked
    if (user.isLocked) {
      // Account locked
      return res.status(423).json({
        error: 'Account locked',
        message: 'Your account has been temporarily locked due to multiple failed login attempts'
      });
    }

    // Check if account is active
    if (!user.isActive) {
      // Account disabled
      return res.status(401).json({
        error: 'Account disabled',
        message: 'Your account has been disabled'
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      // Invalid password
      // Increment login attempts
      await user.incLoginAttempts();

      return res.status(401).json({
        error: 'Invalid credentials',
        message: 'Email or password is incorrect'
      });
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Check if email is verified
    if (!user.isEmailVerified) {
      // Generate tokens even for unverified users so they can access the verification prompt
      const token = generateToken(user._id);
      const refreshToken = generateRefreshToken(user._id);

      return res.status(403).json({
        error: 'Email verification required',
        message: 'Please verify your email address before accessing the app. Check your email for a verification link.',
        requiresEmailVerification: true,
        user: user.toPublicJSON(),
        token,
        refreshToken
      });
    }

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Login successful

    res.json({
      message: 'Login successful',
      user: user.toPublicJSON(),
      token,
      refreshToken
    });

  } catch (error) {
    res.status(500).json({
      error: 'Login failed',
      message: 'Failed to authenticate user'
    });
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user
// @access  Private
router.post('/logout', authenticate, async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Decode token to get expiration
    const jwt = require('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: 'popvia-api',
      audience: 'popvia-users'
    });

        // Add token to blacklist
    const TokenBlacklist = require('../models/TokenBlacklist');
    await TokenBlacklist.addToBlacklist(token, req.user._id, new Date(decoded.exp * 1000));

    // Also blacklist refresh token if provided in request body
    const { refreshToken } = req.body;
    if (refreshToken) {
      try {
        const refreshDecoded = jwt.verify(refreshToken, JWT_SECRET, {
          issuer: 'popvia-api',
          audience: 'popvia-users'
        });
        await TokenBlacklist.addToBlacklist(refreshToken, req.user._id, new Date(refreshDecoded.exp * 1000));
      } catch (refreshError) {
        // Ignore refresh token errors during logout
        console.log('Invalid refresh token during logout:', refreshError.message);
      }
    }

    // Log the logout event
    console.log(`User ${req.user._id} logged out at ${new Date().toISOString()}`);

    res.json({
      message: 'Logged out successfully'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      error: 'Logout failed',
      message: 'Failed to logout'
    });
  }
});

// @route   POST /api/auth/refresh
// @desc    Refresh access token
// @access  Public
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    // Refresh token request received

    if (!refreshToken) {
      // No refresh token provided
      return res.status(400).json({
        error: 'Refresh token required',
        message: 'Please provide a refresh token'
      });
    }

    // Verify refresh token using the same JWT secret
    const jwt = require('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

    // Check if refresh token is blacklisted
    const TokenBlacklist = require('../models/TokenBlacklist');
    const isBlacklisted = await TokenBlacklist.isBlacklisted(refreshToken);
    if (isBlacklisted) {
      return res.status(401).json({
        error: 'Token invalidated',
        message: 'This refresh token has been invalidated due to logout'
      });
    }

    // Verifying refresh token
    const decoded = jwt.verify(refreshToken, JWT_SECRET, {
      issuer: 'popvia-api',
      audience: 'popvia-users'
    });

    // Token decoded successfully

    if (decoded.type !== 'refresh') {
      // Invalid token type
      return res.status(401).json({
        error: 'Invalid token type',
        message: 'Invalid refresh token'
      });
    }

    // Find user
    // Finding user
    const user = await User.findById(decoded.userId).select('-password');
    if (!user || !user.isActive || user.isLocked) {
      // User not found or inactive
      return res.status(401).json({
        error: 'Invalid refresh token',
        message: 'User not found or account inactive'
      });
    }

    // User found and active

    // Generate new tokens
    const newToken = generateToken(user._id);
    const newRefreshToken = generateRefreshToken(user._id);

    // New tokens generated

    res.json({
      message: 'Token refreshed successfully',
      token: newToken,
      refreshToken: newRefreshToken,
      user: user.toPublicJSON()
    });

  } catch (error) {
    res.status(401).json({
      error: 'Token refresh failed',
      message: 'Invalid or expired refresh token'
    });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user profile
// @access  Private
router.get('/me', authenticate, async (req, res) => {
  try {
    // Ensure we have a proper Mongoose document
    const user = await User.findById(req.user._id).select('-password');

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User profile not found'
      });
    }

    res.json({
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('Error in /auth/me:', error);
    res.status(500).json({
      error: 'Failed to get profile',
      message: 'Failed to retrieve user profile'
    });
  }
});

// @route   PUT /api/auth/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', authenticate, requireEmailVerification, validateProfileUpdate, handleValidationErrors, async (req, res) => {
  try {
    const { firstName, lastName, displayName, username, biography, profilePicture, timezone } = req.body;
    const updates = {};

    // Check for username uniqueness if provided
    if (username && username.toLowerCase() !== req.user.username) {
      const existingUser = await User.findByUsername(username);
      if (existingUser) {
        return res.status(409).json({
          error: 'Username taken',
          message: 'This username is already taken'
        });
      }
      updates.username = username.toLowerCase();
    }

    // Add other fields if provided
    if (firstName) updates.firstName = firstName;
    if (lastName) updates.lastName = lastName;
    if (displayName) updates.displayName = displayName;
    if (biography !== undefined) updates.biography = biography;
    if (profilePicture !== undefined) updates.profilePicture = profilePicture;
    if (timezone !== undefined) updates.timezone = timezone;

    // Update user
    await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    );

    // Get the updated user as a proper Mongoose document
    const updatedUser = await User.findById(req.user._id).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User profile not found after update'
      });
    }

    res.json({
      message: 'Profile updated successfully',
      user: updatedUser.toPublicJSON()
    });

  } catch (error) {
    console.error('Error in profile update:', error);
    res.status(500).json({
      error: 'Profile update failed',
      message: 'Failed to update user profile'
    });
  }
});

// @route   PUT /api/auth/profile-picture
// @desc    Update user profile picture only
// @access  Private
router.put('/profile-picture', authenticate, requireEmailVerification, async (req, res) => {
  try {
    const { profilePicture } = req.body;

    if (!profilePicture) {
      return res.status(400).json({
        error: 'Profile picture required',
        message: 'Please provide a profile picture'
      });
    }

    // Update user profile picture
    await User.findByIdAndUpdate(
      req.user._id,
      { profilePicture },
      { new: true, runValidators: true }
    );

    // Get the updated user as a proper Mongoose document
    const updatedUser = await User.findById(req.user._id).select('-password');

    if (!updatedUser) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User profile not found after update'
      });
    }

    res.json({
      message: 'Profile picture updated successfully',
      user: updatedUser.toPublicJSON()
    });

  } catch (error) {
    console.error('Error in profile picture update:', error);
    res.status(500).json({
      error: 'Profile picture update failed',
      message: 'Failed to update profile picture'
    });
  }
});

// @route   PUT /api/auth/change-password
// @desc    Change user password
// @access  Private
router.put('/change-password', authenticate, requireEmailVerification, validatePasswordChange, handleValidationErrors, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    // Verify current password
    const isCurrentPasswordValid = await req.user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        error: 'Invalid current password',
        message: 'Current password is incorrect'
      });
    }

    // Update password
    req.user.password = newPassword;
    await req.user.save();

    res.json({
      message: 'Password changed successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Password change failed',
      message: 'Failed to change password'
    });
  }
});

// @route   POST /api/auth/verify-email
// @desc    Verify email with token
// @access  Public
router.post('/verify-email', async (req, res) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        error: 'Verification token required',
        message: 'Please provide a verification token'
      });
    }

    // Find user by verification token
    const user = await User.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid verification token',
        message: 'Verification token is invalid or has expired'
      });
    }

    // Mark email as verified
    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    await user.save();

    res.json({
      success: true,
      message: 'Email verified successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Email verification failed',
      message: 'Failed to verify email'
    });
  }
});

// @route   POST /api/auth/resend-verification
// @desc    Resend verification email
// @access  Public
router.post('/resend-verification', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email required',
        message: 'Please provide an email address'
      });
    }

    const user = await User.findByEmail(email);
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'No account found with this email address'
      });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({
        error: 'Email already verified',
        message: 'This email address is already verified'
      });
    }

    // Generate new verification token
    user.emailVerificationToken = user.generateToken();
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    await user.save();

    // Send verification email
    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify-email?token=${user.emailVerificationToken}`;
    await sendVerificationEmail(user, verificationUrl);

    res.json({
      message: 'Verification email sent successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to resend verification',
      message: 'Failed to send verification email'
    });
  }
});

// @route   POST /api/auth/forgot-password
// @desc    Request password reset
// @access  Public
router.post('/forgot-password', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        error: 'Email required',
        message: 'Please provide an email address'
      });
    }

    const user = await User.findByEmail(email);
    if (!user) {
      // Don't reveal if user exists or not
      return res.json({
        message: 'If an account with this email exists, a password reset link has been sent'
      });
    }

    // Generate password reset token
    const resetToken = user.generatePasswordResetToken();
    await user.save();

    // Send password reset email
    const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;
    await sendPasswordResetEmail(user, resetUrl);

    res.json({
      message: 'If an account with this email exists, a password reset link has been sent'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Password reset failed',
      message: 'Failed to process password reset request'
    });
  }
});

// @route   POST /api/auth/reset-password
// @desc    Reset password with token
// @access  Public
router.post('/reset-password', validatePasswordChange.slice(1), handleValidationErrors, async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token) {
      return res.status(400).json({
        error: 'Reset token required',
        message: 'Please provide a reset token'
      });
    }

    // Find user by reset token
    const user = await User.findOne({
      passwordResetToken: token,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.status(400).json({
        error: 'Invalid reset token',
        message: 'Reset token is invalid or has expired'
      });
    }

    // Update password
    user.password = newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    await user.save();

    res.json({
      message: 'Password reset successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Password reset failed',
      message: 'Failed to reset password'
    });
  }
});

// @route   GET /api/auth/users
// @desc    Get all users (admin only)
// @access  Private/Admin
router.get('/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', userType = '' } = req.query;

    const query = {};

    // Add search filter
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } }
      ];
    }

    // Add user type filter
    if (userType && ['basic', 'pro', 'admin'].includes(userType)) {
      query.userType = userType;
    }

    const users = await User.find(query)
      .select('-password -emailVerificationToken -passwordResetToken')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      users: users.map(user => user.toPublicJSON()),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalUsers: total,
        usersPerPage: parseInt(limit)
      }
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to get users',
      message: 'Failed to retrieve user list'
    });
  }
});

// @route   DELETE /api/auth/users/:id
// @desc    Delete user (admin only)
// @access  Private/Admin
router.delete('/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Prevent admin from deleting themselves
    if (id === req.user._id.toString()) {
      return res.status(400).json({
        error: 'Cannot delete own account',
        message: 'You cannot delete your own admin account'
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User does not exist'
      });
    }

    await User.findByIdAndDelete(id);

    res.json({
      message: 'User deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to delete user',
      message: 'Failed to delete user account'
    });
  }
});

// @route   PUT /api/auth/users/:id/status
// @desc    Update user status (admin only)
// @access  Private/Admin
router.put('/users/:id/status', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    // Prevent admin from deactivating themselves
    if (id === req.user._id.toString() && !isActive) {
      return res.status(400).json({
        error: 'Cannot deactivate own account',
        message: 'You cannot deactivate your own admin account'
      });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User does not exist'
      });
    }

    res.json({
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      user: user.toPublicJSON()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to update user status',
      message: 'Failed to update user account status'
    });
  }
});

// @route   GET /api/auth/profile/:username
// @desc    Get public user profile by username
// @access  Public
router.get('/profile/:username', async (req, res) => {
  try {
    const { username } = req.params;

    const user = await User.findOne({
      username: username.toLowerCase(),
      isActive: true
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User profile does not exist'
      });
    }

    res.json({
      user: user.toPublicJSON()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to get profile',
      message: 'Failed to retrieve user profile'
    });
  }
});

// @route   GET /api/auth/users/:username
// @desc    Get public user profile by username (alternative endpoint)
// @access  Public
router.get('/users/:username', async (req, res) => {
  try {
    const { username } = req.params;

    const user = await User.findOne({
      username: username.toLowerCase(),
      isActive: true
    });

    if (!user) {
      return res.status(404).json({
        error: 'User not found',
        message: 'User profile does not exist'
      });
    }

    res.json({
      user: user.toPublicJSON()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to get profile',
      message: 'Failed to retrieve user profile'
    });
  }
});

// @route   GET /api/auth/validate
// @desc    Validate current token
// @access  Private
router.get('/validate', authenticate, async (req, res) => {
  try {
    // Token validation successful
    res.json({
      valid: true,
      user: req.user.toPublicJSON()
    });
  } catch (error) {
    res.status(401).json({
      valid: false,
      error: 'Token validation failed',
      message: 'Invalid or expired token'
    });
  }
});

// OAuth Routes
// @route   GET /api/auth/google
// @desc    Initiate Google OAuth login
// @access  Public
router.get('/google', (req, res, next) => {
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account'
  })(req, res, next);
});

// @route   GET /api/auth/google/callback
// @desc    Google OAuth callback
// @access  Public
router.get('/google/callback', (req, res, next) => {
  passport.authenticate('google', { session: false }, (err, user, info) => {
    if (err) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=oauth_failed`);
    }

    if (!user) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=oauth_failed`);
    }

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    // Redirect to frontend with tokens
    const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/oauth-callback?token=${token}&refreshToken=${refreshToken}&provider=google`;
    res.redirect(redirectUrl);
  })(req, res, next);
});



// @route   POST /api/auth/oauth/token
// @desc    Exchange OAuth tokens for JWT (for mobile apps or direct API calls)
// @access  Public
router.post('/oauth/token', async (req, res) => {
  try {
    const { provider, accessToken } = req.body;

    if (!provider || !accessToken) {
      return res.status(400).json({
        error: 'Missing parameters',
        message: 'Provider and access token are required'
      });
    }

    // Verify the OAuth token with the provider
    let userProfile;

    if (provider === 'google') {
      const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` }
      });

      if (!response.ok) {
        return res.status(401).json({
          error: 'Invalid OAuth token',
          message: 'Failed to verify Google OAuth token'
        });
      }

      const profile = await response.json();
      userProfile = {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        firstName: profile.given_name,
        lastName: profile.family_name,
        picture: profile.picture
      };
    } else {
      return res.status(400).json({
        error: 'Unsupported provider',
        message: 'Only Google is supported'
      });
    }

    // Find or create user
    const user = await User.findOrCreateByOAuth(provider, userProfile);

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate tokens
    const token = generateToken(user._id);
    const refreshToken = generateRefreshToken(user._id);

    res.json({
      success: true,
      message: 'OAuth authentication successful',
      user: user.toPublicJSON(),
      token,
      refreshToken
    });

  } catch (error) {
    console.error('OAuth token exchange error:', error);
    res.status(500).json({
      error: 'OAuth authentication failed',
      message: 'Failed to authenticate with OAuth provider'
    });
  }
});

module.exports = router;
