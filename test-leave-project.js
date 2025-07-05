const mongoose = require('mongoose');
const Project = require('./models/Project');
const User = require('./models/User');
require('dotenv').config();

async function testLeaveProject() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB');

    // Find a shared project
    const sharedProject = await Project.findOne({
      isShared: true,
      sharedUsernames: { $exists: true, $ne: [] }
    }).populate('userId');

    if (!sharedProject) {
      console.log('No shared projects found');
      return;
    }

    console.log('Found shared project:', {
      id: sharedProject._id,
      name: sharedProject.name,
      owner: sharedProject.userId?.username,
      sharedUsernames: sharedProject.sharedUsernames,
      isShared: sharedProject.isShared
    });

    // Find a user who is shared with this project
    const sharedUser = await User.findOne({
      username: { $in: sharedProject.sharedUsernames }
    });

    if (!sharedUser) {
      console.log('No shared users found for this project');
      return;
    }

    console.log('Found shared user:', {
      id: sharedUser._id,
      username: sharedUser.username,
      email: sharedUser.email
    });

    // Test the leave logic
    const currentUsername = sharedUser.username.toLowerCase();
    console.log('Current username:', currentUsername);
    console.log('Shared usernames:', sharedProject.sharedUsernames);
    console.log('Has access:', sharedProject.sharedUsernames.includes(currentUsername));

    // Simulate the leave operation
    if (sharedProject.sharedUsernames && sharedProject.sharedUsernames.includes(currentUsername)) {
      sharedProject.sharedUsernames = sharedProject.sharedUsernames.filter(username => username !== currentUsername);

      // If no more shared users, disable sharing
      if (sharedProject.sharedUsernames.length === 0) {
        sharedProject.isShared = false;
        sharedProject.shareToken = null;
        sharedProject.sharePermission = 'readonly';
        sharedProject.shareViewCount = 0;
        sharedProject.lastViewedAt = null;
        sharedProject.shareCreatedAt = null;
        sharedProject.shareExpiresAt = null;
      }

      const updatedProject = await sharedProject.save();
      console.log('Successfully left project. Updated project:', {
        id: updatedProject._id,
        sharedUsernames: updatedProject.sharedUsernames,
        isShared: updatedProject.isShared
      });
    } else {
      console.log('User is not currently shared with this project');
    }

  } catch (error) {
    console.error('Error testing leave project:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Disconnected from MongoDB');
  }
}

testLeaveProject();
