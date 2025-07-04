const jwt = require('jsonwebtoken');
const User = require('../models/User');

// JWT secret from environment variable
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    JWT_SECRET,
    {
      expiresIn: '15m', // 15 minutes for high security
      issuer: 'poptask-api',
      audience: 'poptask-users'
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
      issuer: 'poptask-api',
      audience: 'poptask-users'
    }
  );
};

// Verify JWT token
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET, {
      issuer: 'poptask-api',
      audience: 'poptask-users'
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
  authRateLimit
};
