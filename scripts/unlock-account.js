require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const unlockAccount = async (email, newPassword = null) => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Find user by email
    const user = await User.findByEmail(email);

    if (!user) {
      console.log('❌ User not found');
      return;
    }

    console.log(`📧 Found user: ${user.email}`);
    console.log(`🔒 Current lock status: ${user.isLocked ? 'LOCKED' : 'UNLOCKED'}`);
    console.log(`🔢 Login attempts: ${user.loginAttempts}`);

    // Reset login attempts and unlock account
    await user.resetLoginAttempts();

    // Update password if provided
    if (newPassword) {
      user.password = newPassword;
      await user.save();
      console.log('✅ Password updated successfully!');
    }

    console.log('✅ Account unlocked successfully!');
    console.log('🔓 User can now login');

    // Disconnect from MongoDB
    await mongoose.connection.close();
    console.log('✅ Disconnected from MongoDB');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
};

// Get email and optional password from command line arguments
const email = process.argv[2];
const newPassword = process.argv[3];

if (!email) {
  console.log('Usage: node scripts/unlock-account.js <email> [newPassword]');
  console.log('Example: node scripts/unlock-account.js benvspak@gmail.com');
  console.log('Example: node scripts/unlock-account.js benvspak@gmail.com NewPassword123!');
  process.exit(1);
}

unlockAccount(email, newPassword);
