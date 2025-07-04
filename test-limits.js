const mongoose = require('mongoose');
const Task = require('./models/Task');
const Project = require('./models/Project');
const User = require('./models/User');

// Test the limits implementation
async function testLimits() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    // Create a test user
    const testUser = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      userType: 'basic'
    });
    await testUser.save();
    console.log('✅ Test user created');

    // Test task limits
    console.log('\n🧪 Testing Task Limits:');
    const taskCount = await Task.countDocuments({ userId: testUser._id });
    console.log(`Current task count: ${taskCount}`);

    // Try to create 11 tasks (should fail on the 11th)
    for (let i = 1; i <= 11; i++) {
      try {
        const task = new Task({
          userId: testUser._id,
          title: `Test Task ${i}`,
          description: `Test task ${i}`,
          project: 'general'
        });
        await task.save();
        console.log(`✅ Task ${i} created successfully`);
      } catch (error) {
        console.log(`❌ Task ${i} failed: ${error.message}`);
        break;
      }
    }

    // Test project limits
    console.log('\n🧪 Testing Project Limits:');
    const projectCount = await Project.countDocuments({ userId: testUser._id, active: true });
    console.log(`Current project count: ${projectCount}`);

    // Try to create 4 projects (should fail on the 4th)
    for (let i = 1; i <= 4; i++) {
      try {
        const project = new Project({
          userId: testUser._id,
          name: `Test Project ${i}`,
          description: `Test project ${i}`,
          color: '#3182CE'
        });
        await project.save();
        console.log(`✅ Project ${i} created successfully`);
      } catch (error) {
        console.log(`❌ Project ${i} failed: ${error.message}`);
        break;
      }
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
testLimits();
