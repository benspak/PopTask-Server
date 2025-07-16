const mongoose = require('mongoose');
const TokenBlacklist = require('../models/TokenBlacklist');

// Connect to MongoDB
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/popvia', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected for cleanup');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

// Cleanup expired tokens
const cleanupExpiredTokens = async () => {
  try {
    const result = await TokenBlacklist.cleanupExpired();
    console.log(`Cleaned up ${result.deletedCount} expired tokens from blacklist`);
  } catch (error) {
    console.error('Cleanup error:', error);
  }
};

// Run cleanup
const runCleanup = async () => {
  await connectDB();
  await cleanupExpiredTokens();
  await mongoose.disconnect();
  console.log('Cleanup completed');
};

// Run if called directly
if (require.main === module) {
  runCleanup();
}

module.exports = { cleanupExpiredTokens };
