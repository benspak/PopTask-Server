const mongoose = require('mongoose');
const Task = require('./models/Task');
const Project = require('./models/Project');
const User = require('./models/User');

// Test the limit error handling
async function testLimitErrors() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    // Create a test user
    const testUser = new User({
      email: 'limit-test@example.com',
      password: 'TestPassword123!',
      firstName: 'Limit',
      lastName: 'Test',
      displayName: 'Limit Test User',
      username: 'limittest',
      userType: 'basic'
    });
    await testUser.save();
    console.log('✅ Test user created');

    // Test task limit errors
    console.log('\n🧪 Testing Task Limit Errors:');

    // Create 10 tasks (should succeed)
    for (let i = 1; i <= 10; i++) {
      const task = new Task({
        userId: testUser._id,
        title: `Test Task ${i}`,
        description: `Test task ${i}`,
        project: 'general'
      });
      await task.save();
      console.log(`✅ Task ${i} created successfully`);
    }

    // Try to create 11th task (should fail with limit error)
    try {
      const task11 = new Task({
        userId: testUser._id,
        title: 'Test Task 11',
        description: 'This should fail due to limit',
        project: 'general'
      });
      await task11.save();
      console.log('❌ Task 11 should have failed but succeeded');
    } catch (error) {
      console.log('✅ Task 11 correctly failed with error:', error.message);
    }

    // Test project limit errors
    console.log('\n🧪 Testing Project Limit Errors:');

    // Create 3 projects (should succeed)
    for (let i = 1; i <= 3; i++) {
      const project = new Project({
        userId: testUser._id,
        name: `Test Project ${i}`,
        description: `Test project ${i}`,
        color: '#3182CE'
      });
      await project.save();
      console.log(`✅ Project ${i} created successfully`);
    }

    // Try to create 4th project (should fail with limit error)
    try {
      const project4 = new Project({
        userId: testUser._id,
        name: 'Test Project 4',
        description: 'This should fail due to limit',
        color: '#3182CE'
      });
      await project4.save();
      console.log('❌ Project 4 should have failed but succeeded');
    } catch (error) {
      console.log('✅ Project 4 correctly failed with error:', error.message);
    }

    // Clean up
    await Task.deleteMany({ userId: testUser._id });
    await Project.deleteMany({ userId: testUser._id });
    await User.findByIdAndDelete(testUser._id);
    console.log('\n✅ Cleanup completed');

    await mongoose.connection.close();
    console.log('✅ Database connection closed');

  } catch (error) {
    console.error('❌ Test failed:', error);
    await mongoose.connection.close();
  }
}

// Run the test
testLimitErrors();
