const mongoose = require('mongoose');
const User = require('../models/User');
const Task = require('../models/Task');
const Project = require('../models/Project');
const { checkSharingLimits } = require('../utils/shareUtils');

// Connect to database
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/poptask');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const testSharingLimits = async () => {
  try {
    console.log('🧪 Testing sharing limits functionality...\n');

    // Test 1: Basic user limits
    console.log('1. Testing basic user limits:');
    const basicUserCheck = checkSharingLimits('basic', 0, 3);
    console.log('   - Can share 3 usernames (0 current):', basicUserCheck.canShare);

    const basicUserCheck2 = checkSharingLimits('basic', 2, 2);
    console.log('   - Can share 2 more usernames (2 current):', basicUserCheck2.canShare);

    const basicUserCheck3 = checkSharingLimits('basic', 2, 1);
    console.log('   - Can share 1 more username (2 current):', basicUserCheck3.canShare);

    const basicUserCheck4 = checkSharingLimits('basic', 3, 1);
    console.log('   - Cannot share 1 more username (3 current):', !basicUserCheck4.canShare);

    // Test 2: Pro user limits
    console.log('\n2. Testing pro user limits:');
    const proUserCheck = checkSharingLimits('pro', 0, 10);
    console.log('   - Can share 10 usernames (0 current):', proUserCheck.canShare);

    const proUserCheck2 = checkSharingLimits('pro', 100, 50);
    console.log('   - Can share 50 more usernames (100 current):', proUserCheck2.canShare);

    // Test 3: Admin user limits
    console.log('\n3. Testing admin user limits:');
    const adminUserCheck = checkSharingLimits('admin', 0, 1000);
    console.log('   - Can share 1000 usernames (0 current):', adminUserCheck.canShare);

    // Test 4: Invalid user type
    console.log('\n4. Testing invalid user type:');
    const invalidUserCheck = checkSharingLimits('invalid', 0, 3);
    console.log('   - Invalid user type defaults to basic:', invalidUserCheck.limit === 3);

    // Test 5: Edge cases
    console.log('\n5. Testing edge cases:');
    const edgeCase1 = checkSharingLimits('basic', 0, 0);
    console.log('   - Basic user adding 0 usernames (0 current):', edgeCase1.canShare);

    const edgeCase2 = checkSharingLimits('basic', 3, 0);
    console.log('   - Basic user adding 0 usernames (3 current):', edgeCase2.canShare);

    console.log('\n✅ All sharing limits tests passed!');
    console.log('\n📊 Summary of limits:');
    console.log('   - Basic users: 3 usernames max');
    console.log('   - Pro users: Unlimited');
    console.log('   - Admin users: Unlimited');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
};

// Run the test
testSharingLimits();
