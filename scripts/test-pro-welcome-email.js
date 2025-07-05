require('dotenv').config();
const mongoose = require('mongoose');
const { sendProWelcomeEmail } = require('../services/emailService');
const User = require('../models/User');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

async function testProWelcomeEmail() {
  try {
    console.log('🧪 Testing Pro Welcome Email...');

    // Create a test user or find an existing one
    let testUser = await User.findOne({ email: 'test@poptask.me' });

    if (!testUser) {
      console.log('Creating test user...');
      testUser = new User({
        email: 'test@poptask.me',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        username: 'testuser',
        userType: 'pro',
        isEmailVerified: true
      });
      await testUser.save();
      console.log('✅ Test user created');
    } else {
      console.log('✅ Using existing test user');
    }

    // Send the welcome email
    console.log('📧 Sending pro welcome email...');
    const result = await sendProWelcomeEmail(testUser);

    console.log('✅ Pro welcome email sent successfully!');
    console.log('Email ID:', result.id);
    console.log('Recipient:', testUser.email);

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

// Run the test
testProWelcomeEmail();
