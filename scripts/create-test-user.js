require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const createTestUser = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Check if user already exists
    const existingUser = await User.findByEmail('test@example.com');

    if (existingUser) {
      console.log('⚠️ User already exists, updating password...');
      existingUser.password = 'TestPassword123!';
      await existingUser.save();
      console.log('✅ Password updated successfully!');
    } else {
      // Create new test user
      const testUser = new User({
        email: 'test@example.com',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        username: 'testuser',
        isEmailVerified: true
      });

      await testUser.save();
      console.log('✅ Test user created successfully!');
    }

    console.log('\n📧 Test User Credentials:');
    console.log('   Email: test@example.com');
    console.log('   Password: TestPassword123!');
    console.log('   Username: testuser');

    // Disconnect from MongoDB
    await mongoose.connection.close();
    console.log('\n✅ Disconnected from MongoDB');

  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
};

createTestUser();
