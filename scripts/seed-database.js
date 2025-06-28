const mongoose = require('mongoose');
require('dotenv').config();

const Task = require('../models/Task');
const Project = require('../models/Project');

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
    dueDate: new Date().toISOString().split('T')[0],
    project: 'marketing',
    tags: ['analytics', 'reporting'],
    completed: false
  },
  {
    title: 'Prepare presentation slides',
    description: 'Create compelling presentation materials for the quarterly business review. Include data visualizations, key achievements, and strategic recommendations for stakeholders.',
    dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    project: 'marketing',
    tags: ['presentation', 'Q4'],
    completed: true
  },
  {
    title: 'Update campaign strategy',
    description: 'Revise digital marketing campaign approach based on recent performance data. Optimize targeting parameters, adjust budget allocation, and refine messaging for better engagement.',
    dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    project: 'marketing',
    tags: ['campaign', 'strategy'],
    completed: false
  },
  {
    title: 'Conduct user interviews',
    description: 'Schedule and conduct user research interviews to gather feedback on product features. Document insights, pain points, and improvement suggestions for the development team.',
    dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    project: 'techdev',
    tags: ['research', 'user-feedback'],
    completed: false
  },
  {
    title: 'Organize team meeting',
    description: 'Coordinate weekly team sync meeting, prepare agenda items, and ensure all team members have necessary materials. Focus on project updates and collaborative problem-solving.',
    dueDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    project: 'techdev',
    tags: ['meeting', 'coordination'],
    completed: true
  },
  {
    title: 'Review email inbox',
    description: 'Go through pending emails, respond to urgent messages, and organize important communications. Flag items that require follow-up action.',
    dueDate: new Date().toISOString().split('T')[0],
    project: 'general',
    tags: ['email', 'communication'],
    completed: false
  },
  {
    title: 'Update personal calendar',
    description: 'Review and update personal schedule, add important deadlines, and block time for focused work sessions. Ensure all commitments are properly scheduled.',
    dueDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    project: 'general',
    tags: ['planning', 'organization'],
    completed: false
  },
  {
    title: 'Backup important files',
    description: 'Create backup copies of important documents and project files. Ensure all critical data is safely stored in cloud storage or external drives.',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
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

    // Seed projects
    const createdProjects = await Project.insertMany(sampleProjects);
    console.log(`✅ Created ${createdProjects.length} projects`);

    // Seed tasks
    const createdTasks = await Task.insertMany(sampleTasks);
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
