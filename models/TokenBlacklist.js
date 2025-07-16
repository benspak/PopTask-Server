const mongoose = require('mongoose');

const tokenBlacklistSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  expiresAt: {
    type: Date,
    required: true,
    index: true
  },
  blacklistedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for automatic cleanup of expired tokens
tokenBlacklistSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Static method to add token to blacklist
tokenBlacklistSchema.statics.addToBlacklist = function(token, userId, expiresAt) {
  return this.create({
    token,
    userId,
    expiresAt
  });
};

// Static method to check if token is blacklisted
tokenBlacklistSchema.statics.isBlacklisted = function(token) {
  return this.findOne({ token }).then(blacklistedToken => {
    return !!blacklistedToken;
  });
};

// Static method to cleanup expired tokens
tokenBlacklistSchema.statics.cleanupExpired = function() {
  return this.deleteMany({
    expiresAt: { $lt: new Date() }
  });
};

module.exports = mongoose.model('TokenBlacklist', tokenBlacklistSchema);
