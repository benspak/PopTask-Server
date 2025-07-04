require('dotenv').config();
const mongoose = require('mongoose');
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');

const migrateToUsernameSharing = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('✅ Connected to MongoDB');

    // Get all users to create a mapping from email to username
    const users = await User.find({});
    const emailToUsernameMap = {};
    users.forEach(user => {
      emailToUsernameMap[user.email.toLowerCase()] = user.username.toLowerCase();
    });

    console.log(`📧 Found ${Object.keys(emailToUsernameMap).length} users for email-to-username mapping`);

    // Migrate Projects
    console.log('\n🔄 Migrating projects...');
    const projects = await Project.find({
      allowedEmails: { $exists: true, $ne: [] },
      isShared: true
    });

    let migratedProjects = 0;
    for (const project of projects) {
      if (project.allowedEmails && project.allowedEmails.length > 0) {
        const validUsernames = project.allowedEmails
          .map(email => emailToUsernameMap[email.toLowerCase()])
          .filter(username => username); // Remove undefined values

        if (validUsernames.length > 0) {
          project.sharedUsernames = validUsernames;
          await project.save();
          migratedProjects++;
          console.log(`  ✅ Project "${project.name}": ${project.allowedEmails.length} emails → ${validUsernames.length} usernames`);
        } else {
          console.log(`  ⚠️  Project "${project.name}": No valid usernames found for emails`);
        }
      }
    }

    // Migrate Tasks
    console.log('\n🔄 Migrating tasks...');
    const tasks = await Task.find({
      allowedEmails: { $exists: true, $ne: [] },
      isShared: true
    });

    let migratedTasks = 0;
    for (const task of tasks) {
      if (task.allowedEmails && task.allowedEmails.length > 0) {
        const validUsernames = task.allowedEmails
          .map(email => emailToUsernameMap[email.toLowerCase()])
          .filter(username => username); // Remove undefined values

        if (validUsernames.length > 0) {
          task.sharedUsernames = validUsernames;
          await task.save();
          migratedTasks++;
          console.log(`  ✅ Task "${task.title}": ${task.allowedEmails.length} emails → ${validUsernames.length} usernames`);
        } else {
          console.log(`  ⚠️  Task "${task.title}": No valid usernames found for emails`);
        }
      }
    }

    console.log('\n📊 Migration Summary:');
    console.log(`  Projects migrated: ${migratedProjects}`);
    console.log(`  Tasks migrated: ${migratedTasks}`);
    console.log(`  Total users in system: ${users.length}`);

    // Disconnect from MongoDB
    await mongoose.connection.close();
    console.log('\n✅ Disconnected from MongoDB');

  } catch (error) {
    console.error('❌ Migration error:', error.message);
    process.exit(1);
  }
};

migrateToUsernameSharing();
