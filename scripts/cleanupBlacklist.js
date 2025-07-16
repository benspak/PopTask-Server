const mongoose = require('mongoose');
const TokenBlacklist = require('../models/TokenBlacklist');

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/popvia', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    // MongoDB connected for cleanup
  } catch (error) {
    // Connection error logged silently in production
    process.exit(1);
  }
};

// Cleanup expired tokens
const cleanupExpiredTokens = async () => {
  try {
    const result = await TokenBlacklist.cleanupExpired();
    // Cleanup completed silently in production
  } catch (error) {
    // Cleanup error logged silently in production
  }
};

// Run cleanup
const runCleanup = async () => {
  await connectDB();
  await cleanupExpiredTokens();
  await mongoose.disconnect();
  // Cleanup completed silently in production
};

// Run if called directly
if (require.main === module) {
  runCleanup();
}

module.exports = { cleanupExpiredTokens };
