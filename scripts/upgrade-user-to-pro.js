require('dotenv').config();
const mongoose = require('mongoose');
const { sendProWelcomeEmail } = require('../services/emailService');
const User = require('../models/User');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

async function upgradeUserToPro(email) {
  try {
    console.log(`🔄 Upgrading user ${email} to pro...`);

    // Find the user
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      console.error('❌ User not found');
      return;
    }

    if (user.userType === 'pro') {
      console.log('ℹ️  User is already pro');
      return;
    }

    // Upgrade to pro
    user.userType = 'pro';
    await user.save();
    console.log(`✅ User ${user.email} upgraded to pro`);

    // Send welcome email
    console.log('📧 Sending pro welcome email...');
    const result = await sendProWelcomeEmail(user);

    console.log('✅ Pro welcome email sent successfully!');
    console.log('Email ID:', result.id);
    console.log('Recipient:', user.email);

  } catch (error) {
    console.error('❌ Upgrade failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

// Get email from command line argument
const email = process.argv[2];

if (!email) {
  console.error('❌ Please provide an email address');
  console.log('Usage: node upgrade-user-to-pro.js <email>');
  process.exit(1);
}

// Run the upgrade
upgradeUserToPro(email);
