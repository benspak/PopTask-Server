const mongoose = require('mongoose');
require('dotenv').config();

const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');

// Sample projects data
const sampleProjects = [
  {
    name: 'general',
    description: 'General tasks and miscellaneous work',
    color: '#805AD5'
  },
  {
    name: 'marketing',
    description: 'Campaign management & analytics',
    color: '#3182CE'
  },
  {
    name: 'techdev',
    description: 'Development & technical tasks',
    color: '#38A169'
  },
  {
    name: 'design',
    description: 'UI/UX & creative work',
    color: '#D69E2E'
  },
  {
    name: 'sales',
    description: 'Client relations & deals',
    color: '#E53E3E'
  }
];

// Sample tasks data
const sampleTasks = [
  {
    title: 'Review analytics report',
    description: 'Analyze weekly performance metrics, identify key trends, and prepare insights for the marketing team. Focus on conversion rates, user engagement, and ROI across all campaigns.',
    dueDate: '2025-07-07', // Monday
    project: 'marketing',
    tags: ['analytics', 'reporting'],
    completed: false
  },
  {
    title: 'Prepare presentation slides',
    description: 'Create compelling presentation materials for the quarterly business review. Include data visualizations, key achievements, and strategic recommendations for stakeholders.',
    dueDate: '2025-07-08', // Tuesday
    project: 'marketing',
    tags: ['presentation', 'Q4'],
    completed: true
  },
  {
    title: 'Update campaign strategy',
    description: 'Revise digital marketing campaign approach based on recent performance data. Optimize targeting parameters, adjust budget allocation, and refine messaging for better engagement.',
    dueDate: '2025-07-09', // Wednesday
    project: 'marketing',
    tags: ['campaign', 'strategy'],
    completed: false
  },
  {
    title: 'Conduct user interviews',
    description: 'Schedule and conduct user research interviews to gather feedback on product features. Document insights, pain points, and improvement suggestions for the development team.',
    dueDate: '2025-07-10', // Thursday
    project: 'techdev',
    tags: ['research', 'user-feedback'],
    completed: false
  },
  {
    title: 'Organize team meeting',
    description: 'Coordinate weekly team sync meeting, prepare agenda items, and ensure all team members have necessary materials. Focus on project updates and collaborative problem-solving.',
    dueDate: '2025-07-11', // Friday
    project: 'techdev',
    tags: ['meeting', 'coordination'],
    completed: true
  },
  {
    title: 'Review email inbox',
    description: 'Go through pending emails, respond to urgent messages, and organize important communications. Flag items that require follow-up action.',
    dueDate: '2025-07-12', // Saturday
    project: 'general',
    tags: ['email', 'communication'],
    completed: false
  },
  {
    title: 'Update personal calendar',
    description: 'Review and update personal schedule, add important deadlines, and block time for focused work sessions. Ensure all commitments are properly scheduled.',
    dueDate: '2025-07-13', // Sunday
    project: 'general',
    tags: ['planning', 'organization'],
    completed: false
  },
  {
    title: 'Backup important files',
    description: 'Create backup copies of important documents and project files. Ensure all critical data is safely stored in cloud storage or external drives.',
    dueDate: '2025-07-14', // Next Monday
    project: 'general',
    tags: ['backup', 'maintenance'],
    completed: true
  }
];

// Connect to MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

// Seed the database
const seedDatabase = async () => {
  try {
    console.log('🌱 Starting database seeding...');

    // Clear existing data
    await Task.deleteMany({});
    await Project.deleteMany({});
    console.log('🗑️ Cleared existing data');

    // Create or get test user
    let testUser = await User.findByEmail('test@example.com');
    if (!testUser) {
      testUser = new User({
        email: 'test@example.com',
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        username: 'testuser',
        isEmailVerified: true
      });
      await testUser.save();
      console.log('✅ Created test user');
    } else {
      console.log('✅ Using existing test user');
    }

    // Add userId to all sample projects
    const projectsWithUserId = sampleProjects.map(project => ({
      ...project,
      userId: testUser._id
    }));

    // Seed projects
    const createdProjects = await Project.insertMany(projectsWithUserId);
    console.log(`✅ Created ${createdProjects.length} projects`);

    // Add userId to all sample tasks
    const tasksWithUserId = sampleTasks.map(task => ({
      ...task,
      userId: testUser._id
    }));

    // Seed tasks
    const createdTasks = await Task.insertMany(tasksWithUserId);
    console.log(`✅ Created ${createdTasks.length} tasks`);

    console.log('🎉 Database seeding completed successfully!');
    console.log('\n📊 Summary:');
    console.log(`   Projects: ${createdProjects.length}`);
    console.log(`   Tasks: ${createdTasks.length}`);

    // Display created data
    console.log('\n📋 Created Projects:');
    createdProjects.forEach(project => {
      console.log(`   - ${project.name}: ${project.description}`);
    });

    console.log('\n📝 Created Tasks:');
    createdTasks.forEach(task => {
      console.log(`   - ${task.title} (${task.project})`);
    });

  } catch (error) {
    console.error('❌ Error seeding database:', error);
  } finally {
    // Close the connection
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
    process.exit(0);
  }
};

// Run the seeding
const runSeeding = async () => {
  await connectDB();
  await seedDatabase();
};

runSeeding();
