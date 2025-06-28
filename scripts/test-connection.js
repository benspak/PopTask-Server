#!/usr/bin/env node

const mongoose = require('mongoose');

// Test connection strings
const testConnections = [
  {
    name: 'Local MongoDB (No Auth)',
    uri: 'mongodb://localhost:27017/task-dashboard'
  },
  {
    name: 'Local MongoDB (With Auth)',
    uri: 'mongodb://admin:password@localhost:27017/task-dashboard?authSource=admin'
  },
  {
    name: 'Docker MongoDB',
    uri: 'mongodb://mongodb:27017/task-dashboard'
  },
  {
    name: 'Test Database',
    uri: 'mongodb://localhost:27017/task-dashboard-test'
  }
];

async function testConnection(connection) {
  console.log(`\n🧪 Testing: ${connection.name}`);
  console.log(`🔗 URI: ${connection.uri}`);

  try {
    await mongoose.connect(connection.uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 5000, // 5 second timeout
    });

    console.log('✅ Connection successful!');

    // Test basic operations
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    console.log(`📊 Collections found: ${collections.length}`);

    await mongoose.disconnect();
    return true;
  } catch (error) {
    console.log(`❌ Connection failed: ${error.message}`);
    return false;
  }
}

async function runTests() {
  console.log('🔗 MongoDB Connection Tester\n');

  let successCount = 0;
  const totalTests = testConnections.length;

  for (const connection of testConnections) {
    const success = await testConnection(connection);
    if (success) successCount++;
  }

  console.log(`\n📊 Test Results: ${successCount}/${totalTests} connections successful`);

  if (successCount === 0) {
    console.log('\n💡 Troubleshooting tips:');
    console.log('1. Make sure MongoDB is installed and running');
    console.log('2. Check if MongoDB is running on port 27017');
    console.log('3. For Docker, make sure the MongoDB container is running');
    console.log('4. For authentication, verify username and password');
  } else {
    console.log('\n🎉 At least one connection is working!');
  }
}

// Handle command line arguments
const args = process.argv.slice(2);
if (args.length > 0) {
  const customUri = args[0];
  console.log('🔗 Testing Custom Connection String\n');
  testConnection({ name: 'Custom Connection', uri: customUri });
} else {
  runTests();
}
