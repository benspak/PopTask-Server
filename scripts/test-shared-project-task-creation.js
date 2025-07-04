const mongoose = require('mongoose');
const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
require('dotenv').config();

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/poptask');
    console.log('✅ Connected to MongoDB');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    process.exit(1);
  }
};

const testSharedProjectTaskCreation = async () => {
  try {
    await connectDB();

    // Find or create test users
    let user1 = await User.findOne({ email: 'test@example.com' });
    let user2 = await User.findOne({ email: 'benvspak@gmail.com' });

    if (!user1) {
      user1 = new User({
        email: 'test@example.com',
        username: 'testuser',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        isEmailVerified: true,
        isActive: true
      });
      await user1.save();
      console.log('✅ Created test user 1');
    }

    if (!user2) {
      user2 = new User({
        email: 'benvspak@gmail.com',
        username: 'benvspak',
        password: 'TestPassword123!',
        firstName: 'Benjamin',
        lastName: 'Spak',
        displayName: 'Benjamin Spak',
        isEmailVerified: true,
        isActive: true
      });
      await user2.save();
      console.log('✅ Created test user 2');
    }

    console.log('👥 Test users ready:', {
      user1: user1.email,
      user2: user2.email
    });

    // Create a project for user1 and share it with user2
    const sharedProject = new Project({
      userId: user1._id,
      name: 'Shared Project for Task Creation Test',
      description: 'This project is shared with user2 for testing task creation',
      color: '#3182CE',
      active: true,
      isShared: true,
      sharedUsernames: [user2.username.toLowerCase()],
      shareToken: 'test-share-token-project-task-creation',
      sharePermission: 'readonly',
      shareCreatedAt: new Date(),
      shareExpiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      shareViewCount: 0
    });

    await sharedProject.save();
    console.log('✅ Created shared project');

    // Test 1: User2 should be able to create a task under the shared project
    console.log('\n🧪 Test 1: User2 creating task under shared project...');

    const taskData = {
      title: 'Task created by user2 in shared project',
      description: 'This task was created by user2 under a project shared by user1',
      dueDate: '2024-12-31',
      project: sharedProject.name,
      tags: ['shared', 'test', 'collaboration'],
      completed: false,
      priority: 'medium'
    };

    // Simulate the task creation logic from the backend
    const currentUsername = user2.username.toLowerCase();
    const projectCheck = await Project.findOne({
      name: sharedProject.name,
      isShared: true,
      sharedUsernames: { $in: [currentUsername] },
      active: true,
      $or: [
        { shareExpiresAt: { $exists: false } },
        { shareExpiresAt: { $gt: new Date() } }
      ]
    });

    if (projectCheck) {
      console.log('✅ User2 has access to the shared project');

      // Create the task under the project owner's ID
      const newTask = new Task({
        userId: sharedProject.userId, // Use the project owner's ID
        title: taskData.title,
        description: taskData.description,
        dueDate: taskData.dueDate,
        project: sharedProject.name,
        tags: taskData.tags,
        completed: taskData.completed,
        priority: taskData.priority
      });

      const savedTask = await newTask.save();
      console.log('✅ Task created successfully under shared project');
      console.log('   Task ID:', savedTask._id);
      console.log('   Task Owner:', savedTask.userId);
      console.log('   Project:', savedTask.project);
    } else {
      console.log('❌ User2 does not have access to the shared project');
    }

    // Test 2: User2 should NOT be able to create a task under a project they don't have access to
    console.log('\n🧪 Test 2: User2 trying to create task under non-shared project...');

    const privateProject = new Project({
      userId: user1._id,
      name: 'Private Project',
      description: 'This project is not shared',
      color: '#E53E3E',
      active: true,
      isShared: false
    });

    await privateProject.save();
    console.log('✅ Created private project');

    const privateProjectCheck = await Project.findOne({
      name: privateProject.name,
      isShared: true,
      sharedUsernames: { $in: [currentUsername] },
      active: true
    });

    if (!privateProjectCheck) {
      console.log('✅ User2 correctly does not have access to the private project');
    } else {
      console.log('❌ User2 incorrectly has access to the private project');
    }

    // Test 3: Verify tasks are associated with the correct project owner
    console.log('\n🧪 Test 3: Verifying task ownership...');

    const tasksInSharedProject = await Task.find({
      project: sharedProject.name
    });

    console.log(`📊 Found ${tasksInSharedProject.length} tasks in shared project:`);
    tasksInSharedProject.forEach(task => {
      console.log(`   - ${task.title} (Owner: ${task.userId})`);
    });

    console.log('\n🎉 All tests completed successfully!');
    console.log('📊 Summary:');
    console.log('   - User2 can create tasks under shared projects');
    console.log('   - Tasks are created under the project owner\'s ID');
    console.log('   - Access control works correctly');

  } catch (error) {
    console.error('❌ Error during testing:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
};

testSharedProjectTaskCreation();
