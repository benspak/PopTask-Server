#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

// Atlas credentials from user input
const username = 'bns';
const password = 'bns';
const clusterUrl = 'poptask.q1q5ydp.mongodb.net';
const databaseName = 'task-dashboard';

// Build connection string
const connectionString = `mongodb+srv://${username}:${password}@${clusterUrl}/${databaseName}?retryWrites=true&w=majority`;

// Create .env content
const envContent = `# Server Configuration
PORT=3001
NODE_ENV=development

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# MongoDB Atlas Connection String
MONGODB_URI=${connectionString}

# Optional: Authentication (for future use)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=30d

# Optional: Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100`;

// Write to .env file
const envPath = path.join(__dirname, '.env');
fs.writeFileSync(envPath, envContent);

console.log('🔗 MongoDB Atlas Connection Setup Complete!\n');
console.log('✅ Atlas connection string created:');
console.log('='.repeat(60));
console.log(connectionString);
console.log('='.repeat(60));
console.log(`\n📄 .env file created at: ${envPath}`);

// Test the connection
console.log('\n🧪 Testing Atlas connection...');

const mongoose = require('mongoose');

mongoose.connect(connectionString, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 10000, // 10 second timeout for Atlas
})
.then(() => {
  console.log('✅ Atlas connection successful!');
  console.log('🎉 Your MongoDB Atlas is ready to use!');
  return mongoose.disconnect();
})
.catch((error) => {
  console.log('❌ Atlas connection failed:', error.message);
  console.log('\n💡 Troubleshooting tips:');
  console.log('1. Check your username and password');
  console.log('2. Verify your cluster URL is correct');
  console.log('3. Make sure your IP is whitelisted in Atlas');
  console.log('4. Check if your Atlas cluster is running');
  console.log('5. Ensure your Atlas cluster is not paused');
})
.finally(() => {
  console.log('\n📝 Next steps:');
  console.log('1. Start your backend server: npm start');
  console.log('2. Your frontend will connect to the Atlas database');
  console.log('3. Check the MongoDB Atlas dashboard to see your data');
});
