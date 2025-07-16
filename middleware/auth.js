const jwt = require('jsonwebtoken');
const User = require('../models/User');
const TokenBlacklist = require('../models/TokenBlacklist');

// JWT secret from environment variable
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    JWT_SECRET,
    {
      expiresIn: '15m', // 15 minutes for high security
      issuer: 'popvia-api',
      audience: 'popvia-users'
    }
  );
};

// Generate refresh token
const generateRefreshToken = (userId) => {
  return jwt.sign(
    { userId, type: 'refresh' },
    JWT_SECRET,
    {
      expiresIn: '7d', // 7 days
      issuer: 'popvia-api',
      audience: 'popvia-users'
    }
  );
};

// Verify JWT token
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET, {
      issuer: 'popvia-api',
      audience: 'popvia-users'
    });
  } catch (error) {
    throw new Error('Invalid token');
  }
};

// Authentication middleware
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Authentication required',
        message: 'No token provided'
      });
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Check if token is blacklisted
    const isBlacklisted = await TokenBlacklist.isBlacklisted(token);
    if (isBlacklisted) {
      return res.status(401).json({
        error: 'Token invalidated',
        message: 'This token has been invalidated due to logout'
      });
    }

    const decoded = verifyToken(token);

    // Find user by ID
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: 'User not found'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({
        error: 'Account disabled',
        message: 'Your account has been disabled'
      });
    }

    if (user.isLocked) {
      return res.status(401).json({
        error: 'Account locked',
        message: 'Your account has been temporarily locked due to multiple failed login attempts'
      });
    }

    // Check if email is verified for all authenticated routes
    // TEMPORARILY DISABLED FOR DEVELOPMENT - REMOVE THIS COMMENT BLOCK IN PRODUCTION
    /*
    if (!user.isEmailVerified) {
      return res.status(403).json({
        error: 'Email verification required',
        message: 'Please verify your email address before accessing the app. Check your email for a verification link.',
        requiresEmailVerification: true,
        user: user.toPublicJSON()
      });
    }
    */

    // Add user to request object
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      error: 'Authentication failed',
      message: 'Invalid or expired token'
    });
  }
};

// Optional authentication middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.substring(7);
    const decoded = verifyToken(token);

    const user = await User.findById(decoded.userId).select('-password');

    if (user && user.isActive && !user.isLocked) {
      req.user = user;
    }

    next();
  } catch (error) {
    // Continue without authentication
    next();
  }
};

// Email verification required middleware
const requireEmailVerification = (req, res, next) => {
  if (!req.user.isEmailVerified) {
    return res.status(403).json({
      error: 'Email verification required',
      message: 'Please verify your email address before accessing this feature'
    });
  }
  next();
};

// Admin authorization middleware
const requireAdmin = (req, res, next) => {
  if (req.user.userType !== 'admin') {
    return res.status(403).json({
      error: 'Admin access required',
      message: 'You do not have permission to access this resource'
    });
  }
  next();
};

// Pro or Admin authorization middleware
const requireProOrAdmin = (req, res, next) => {
  if (!['pro', 'admin'].includes(req.user.userType)) {
    return res.status(403).json({
      error: 'Pro access required',
      message: 'This feature requires a Pro or Admin account'
    });
  }
  next();
};

// Resource ownership middleware
const requireOwnership = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params.id || req.params.taskId || req.params.projectId;

      if (!resourceId) {
        return res.status(400).json({
          error: 'Resource ID required',
          message: 'Resource ID is missing from request'
        });
      }

      const resource = await resourceModel.findById(resourceId);

      if (!resource) {
        return res.status(404).json({
          error: 'Resource not found',
          message: 'The requested resource does not exist'
        });
      }

      // Admin can access any resource (read-only)
      if (req.user.userType === 'admin') {
        req.resource = resource;
        return next();
      }

      // Check if user owns the resource
      if (resource.userId && resource.userId.toString() === req.user._id.toString()) {
        req.resource = resource;
        return next();
      }

      // Check if resource is shared and user has access
      if (resource.isShared && resource.shareToken) {
        // For shared resources, we'll handle access control in the specific routes
        req.resource = resource;
        return next();
      }

      return res.status(403).json({
        error: 'Access denied',
        message: 'You do not have permission to access this resource'
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Server error',
        message: 'Failed to verify resource ownership'
      });
    }
  };
};

// Rate limiting for authentication endpoints
const authRateLimit = {
  windowMs: 1 * 60 * 1000, // 1 minute (reduced for development)
  max: 50, // limit each IP to 50 requests per windowMs (increased for development)
  message: {
    error: 'Too many authentication attempts',
    message: 'Please try again later'
  }
};

// Middleware to require authentication for shared content
const requireSharedAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required to access shared content. Please create an account and verify your email.'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'User not found. Please create an account and verify your email.'
      });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        error: 'Email verification required to access shared content. Please verify your email address.'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        error: 'Invalid authentication token. Please create an account and verify your email.'
      });
    }

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        error: 'Authentication token expired. Please log in again.'
      });
    }


    return res.status(500).json({
      success: false,
      error: 'Authentication error. Please try again.'
    });
  }
};

// Middleware for optional authentication on shared content (allows public read access)
const optionalSharedAuth = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      // Allow access without authentication for read operations
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (user && user.emailVerified) {
      req.user = user;
    } else {
      req.user = null;
    }

    next();
  } catch (error) {
    // Continue without authentication for read operations
    req.user = null;
    next();
  }
};

// Middleware to check username-based access for shared content
const checkUsernameAccess = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const token = req.params.token;
      const resource = await resourceModel.findOne({
        shareToken: token,
        isShared: true
      });

      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Shared content not found or no longer available'
        });
      }

      // If user is authenticated, check if they have username-based access
      if (req.user && resource.sharedUsernames && resource.sharedUsernames.length > 0) {
        const userUsername = req.user.username.toLowerCase();
        const hasUsernameAccess = resource.sharedUsernames.includes(userUsername);

        if (hasUsernameAccess) {
          // User has username-based access, allow editing
          req.resource = resource;
          req.hasUsernameAccess = true;
          return next();
        }
      }

      // Continue with normal flow (no username access or no user)
      req.resource = resource;
      req.hasUsernameAccess = false;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to check username access'
      });
    }
  };
};

// Middleware to check email-based access for shared content (for backward compatibility)
const checkEmailAccess = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const token = req.params.token;
      const resource = await resourceModel.findOne({
        shareToken: token,
        isShared: true
      });

      if (!resource) {
        return res.status(404).json({
          success: false,
          error: 'Shared content not found or no longer available'
        });
      }

      // If user is authenticated, check if they have email-based access
      if (req.user && resource.allowedEmails && resource.allowedEmails.length > 0) {
        const userEmail = req.user.email.toLowerCase();
        const hasEmailAccess = resource.allowedEmails.includes(userEmail);

        if (hasEmailAccess) {
          // User has email-based access, allow editing
          req.resource = resource;
          req.hasEmailAccess = true;
          return next();
        }
      }

      // Continue with normal flow (no email access or no user)
      req.resource = resource;
      req.hasEmailAccess = false;
      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        error: 'Failed to check email access'
      });
    }
  };
};

// Middleware to allow both owners and username-shared users to edit content
const requireOwnershipOrUsernameAccess = (resourceModel) => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params.id || req.params.taskId || req.params.projectId;

      if (!resourceId) {
        return res.status(400).json({
          error: 'Resource ID required',
          message: 'Resource ID is missing from request'
        });
      }

      const resource = await resourceModel.findById(resourceId);

      if (!resource) {
        return res.status(404).json({
          error: 'Resource not found',
          message: 'The requested resource does not exist'
        });
      }

      // Ensure user is authenticated (this should be called after authenticate middleware)
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentication required',
          message: 'You must be logged in to access this resource'
        });
      }

      // Admin can access any resource (read-only)
      if (req.user.userType === 'admin') {
        req.resource = resource;
        return next();
      }

      // Check if user owns the resource
      if (resource.userId && resource.userId.toString() === req.user._id.toString()) {
        req.resource = resource;
        return next();
      }

      // Check if user has username-based access to shared content
      if (resource.isShared && resource.sharedUsernames && resource.sharedUsernames.length > 0) {
        const userUsername = req.user.username.toLowerCase();
        const hasUsernameAccess = resource.sharedUsernames.includes(userUsername);

        if (hasUsernameAccess) {
          // User has username-based access, allow editing
          req.resource = resource;
          req.hasUsernameAccess = true;
          return next();
        }
      }

      return res.status(403).json({
        error: 'Access denied',
        message: 'You do not have permission to access this resource'
      });
    } catch (error) {
      return res.status(500).json({
        error: 'Server error',
        message: 'Failed to verify resource access'
      });
    }
  };
};

module.exports = {
  generateToken,
  generateRefreshToken,
  verifyToken,
  authenticate,
  optionalAuth,
  requireEmailVerification,
  requireAdmin,
  requireProOrAdmin,
  requireOwnership,
  requireOwnershipOrUsernameAccess,
  authRateLimit,
  requireSharedAuth,
  optionalSharedAuth,
  checkEmailAccess,
  checkUsernameAccess
};
