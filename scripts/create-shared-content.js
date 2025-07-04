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
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const createSharedContent = async () => {
  try {
    await connectDB();

    // Find the test users
    const user1 = await User.findOne({ email: 'test@example.com' });
    const user2 = await User.findOne({ email: 'benvspak@gmail.com' });

    if (!user1 || !user2) {
      console.error('❌ Test users not found');
      return;
    }

    console.log('👥 Found test users:', {
      user1: user1.email,
      user2: user2.email
    });

    // Create a task for user1 and share it with user2
    const sharedTask = new Task({
      userId: user1._id,
      title: 'Shared Task from User 1',
      description: 'This task is shared with user2',
      project: 'general',
      tags: ['shared', 'collaboration'],
      completed: false,
      isShared: true,
      sharedUsernames: [user2.username.toLowerCase()],
      shareToken: 'test-share-token-task-123',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedTask.save();
    console.log('✅ Created shared task');

    // Create a project for user1 and share it with user2
    const sharedProject = new Project({
      userId: user1._id,
      name: 'Shared Project from User 1',
      description: 'This project is shared with user2',
      color: '#3182CE',
      active: true,
      isShared: true,
      sharedUsernames: [user2.username.toLowerCase()],
      shareToken: 'test-share-token-project-123',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedProject.save();
    console.log('✅ Created shared project');

    // Create a task for user2 and share it with user1
    const sharedTask2 = new Task({
      userId: user2._id,
      title: 'Shared Task from Admin',
      description: 'This task is shared with user1',
      project: 'general',
      tags: ['shared', 'admin'],
      completed: true,
      isShared: true,
      sharedUsernames: [user1.username.toLowerCase()],
      shareToken: 'test-share-token-task-456',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedTask2.save();
    console.log('✅ Created second shared task');

    // Create a project for user2 and share it with user1
    const sharedProject2 = new Project({
      userId: user2._id,
      name: 'Shared Project from Admin',
      description: 'This project is shared with user1',
      color: '#E53E3E',
      active: true,
      isShared: true,
      sharedUsernames: [user1.username.toLowerCase()],
      shareToken: 'test-share-token-project-456',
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
    console.log('   - Shared between test@example.com and benvspak@gmail.com');

  } catch (error) {
    console.error('❌ Error creating shared content:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

createSharedContent();
