const mongoose = require('mongoose');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/poptask', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const User = require('./models/User');

async function verifyTestUser() {
  try {
    console.log('Connecting to database...');
    await mongoose.connection.asPromise();
    console.log('Connected to database');

    // Find the test user
    const user = await User.findOne({ email: 'test@example.com' });

    if (!user) {
      console.log('Test user not found. Creating one...');
      const newUser = new User({
        email: 'test@example.com',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        username: 'testuser',
        isEmailVerified: true, // Set to true for testing
        isActive: true
      });
      await newUser.save();
      console.log('✅ Test user created and verified');
    } else {
      console.log('Test user found. Verifying email...');
      user.isEmailVerified = true;
      await user.save();
      console.log('✅ Test user email verified');
    }

    // Test login
    console.log('\nTesting login...');
    const loginResponse = await fetch('http://localhost:3001/api/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'test@example.com',
        password: 'TestPassword123!'
      })
    });

    const loginResult = await loginResponse.json();

    if (loginResponse.ok) {
      console.log('✅ Login successful');
      console.log('Token:', loginResult.token ? 'Present' : 'Missing');
      console.log('Refresh Token:', loginResult.refreshToken ? 'Present' : 'Missing');

      // Test companies endpoint
      console.log('\nTesting companies endpoint...');
      const companiesResponse = await fetch('http://localhost:3001/api/companies?includeVerified=true', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${loginResult.token}`,
          'Content-Type': 'application/json',
        }
      });

      const companiesResult = await companiesResponse.json();

      if (companiesResponse.ok) {
        console.log('✅ Companies endpoint working');
        console.log(`Found ${companiesResult.data?.length || 0} companies`);
      } else {
        console.log('❌ Companies endpoint failed:', companiesResult);
      }

    } else {
      console.log('❌ Login failed:', loginResult);
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Database connection closed');
  }
}

verifyTestUser();
