#!/usr/bin/env node

require('dotenv').config();
const mongoose = require('mongoose');

console.log('🔗 Testing MongoDB Atlas Connection from .env file\n');

const connectionString = process.env.MONGODB_URI;

if (!connectionString) {
  console.log('❌ MONGODB_URI not found in .env file');
  process.exit(1);
}

console.log('🔗 Connection string (password hidden):');
const maskedUri = connectionString.replace(/:([^@]+)@/, ':****@');
console.log(maskedUri);
console.log('');

console.log('🧪 Testing connection...');

mongoose.connect(connectionString, {
  serverSelectionTimeoutMS: 10000, // 10 second timeout for Atlas
})
.then(() => {
  console.log('✅ Atlas connection successful!');
  console.log('🎉 Your MongoDB Atlas is ready to use!');

  // Test basic operations
  const db = mongoose.connection.db;
  return db.listCollections().toArray();
})
.then((collections) => {
  console.log(`📊 Collections found: ${collections.length}`);
  if (collections.length > 0) {
    console.log('Collections:', collections.map(c => c.name).join(', '));
  }
  return mongoose.disconnect();
})
.catch((error) => {
  console.log('❌ Atlas connection failed:', error.message);
  console.log('\n💡 Troubleshooting tips:');
  console.log('1. Check your username and password in .env file');
  console.log('2. Verify your cluster URL is correct');
  console.log('3. Make sure your IP is whitelisted in Atlas');
  console.log('4. Check if your Atlas cluster is running');
  console.log('5. Ensure your Atlas cluster is not paused');
  console.log('6. Try connecting from MongoDB Atlas dashboard');
})
.finally(() => {
  console.log('\n📝 Next steps:');
  console.log('1. Start your backend server: npm start');
  console.log('2. Your frontend will connect to the Atlas database');
  console.log('3. Check the MongoDB Atlas dashboard to see your data');
});
