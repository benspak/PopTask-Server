const mongoose = require('mongoose');
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
require('dotenv').config();

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

const shareWithBob = async () => {
  try {
    await connectDB();

    // Find the users
    const bob = await User.findOne({ username: 'bob' });
    const benvspak = await User.findOne({ username: 'benvspak' });

    if (!bob || !benvspak) {
      console.error('❌ Users not found');
      return;
    }

    console.log('👥 Found users:', {
      bob: bob.email,
      benvspak: benvspak.email
    });

    // Create a task for benvspak and share it with bob
    const sharedTask = new Task({
      userId: benvspak._id,
      title: 'Task Shared with Bob',
      description: 'This task is shared with bob for testing',
      project: 'general',
      tags: ['shared', 'testing'],
      completed: false,
      isShared: true,
      sharedUsernames: [bob.username.toLowerCase()],
      shareToken: 'test-share-token-task-bob-123',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedTask.save();
    console.log('✅ Created shared task for bob');

    // Create a project for benvspak and share it with bob
    const sharedProject = new Project({
      userId: benvspak._id,
      name: 'Project Shared with Bob',
      description: 'This project is shared with bob for testing',
      color: '#38A169',
      active: true,
      isShared: true,
      sharedUsernames: [bob.username.toLowerCase()],
      shareToken: 'test-share-token-project-bob-123',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedProject.save();
    console.log('✅ Created shared project for bob');

    // Create a task for bob and share it with benvspak
    const sharedTask2 = new Task({
      userId: bob._id,
      title: 'Bob\'s Shared Task',
      description: 'This task is shared by bob',
      project: 'general',
      tags: ['shared', 'bob'],
      completed: true,
      isShared: true,
      sharedUsernames: [benvspak.username.toLowerCase()],
      shareToken: 'test-share-token-task-bob-456',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedTask2.save();
    console.log('✅ Created second shared task');

    // Create a project for bob and share it with benvspak
    const sharedProject2 = new Project({
      userId: bob._id,
      name: 'Bob\'s Shared Project',
      description: 'This project is shared by bob',
      color: '#D69E2E',
      active: true,
      isShared: true,
      sharedUsernames: [benvspak.username.toLowerCase()],
      shareToken: 'test-share-token-project-bob-456',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedProject2.save();
    console.log('✅ Created second shared project');

    console.log('🎉 Shared content creation completed!');
    console.log('📊 Summary:');
    console.log('   - 2 shared tasks');
    console.log('   - 2 shared projects');
    console.log('   - Shared between bob and benvspak');

  } catch (error) {
    console.error('❌ Error creating shared content:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

shareWithBob();
