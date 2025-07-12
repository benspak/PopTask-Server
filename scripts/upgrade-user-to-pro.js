const mongoose = require('mongoose');
const User = require('../models/User');
const { sendProWelcomeEmail } = require('../services/emailService');
require('dotenv').config();

async function upgradeUserToPro(email) {
  try {
    console.log('🔧 Manually upgrading user to Pro...\n');

    if (!email) {
      console.error('❌ Please provide an email address');
      console.log('Usage: node scripts/upgrade-user-to-pro.js user@example.com');
      return;
    }

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Find the user
    console.log(`🔍 Looking for user: ${email}`);
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      console.log('❌ User not found');
      return;
    }

    console.log('👤 User found:');
    console.log(`  - ID: ${user._id}`);
    console.log(`  - Email: ${user.email}`);
    console.log(`  - Current User Type: ${user.userType}`);
    console.log(`  - Created: ${user.createdAt.toLocaleDateString()}`);

    if (user.userType === 'pro') {
      console.log('ℹ️ User is already Pro');
      return;
    }

    // Upgrade to pro
    user.userType = 'pro';
    await user.save();
    console.log('✅ User upgraded to Pro successfully');

    // Send welcome email
    try {
      await sendProWelcomeEmail(user);
      console.log('📧 Pro welcome email sent successfully');
    } catch (emailError) {
      console.error('❌ Failed to send pro welcome email:', emailError);
    }

    console.log('\n🎉 User upgrade completed!');
    console.log('The user should now have Pro access in the app.');

  } catch (error) {
    console.error('❌ Upgrade failed:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n✅ Disconnected from MongoDB');
  }
}

// Get email from command line argument
const email = process.argv[2];
upgradeUserToPro(email);
