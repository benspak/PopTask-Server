#!/usr/bin/env node

const readline = require('readline');
const fs = require('fs');
const path = require('path');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function setupAtlasConnection() {
  console.log('🔗 MongoDB Atlas Connection Setup\n');

  try {
    // Get Atlas credentials
    const username = await question('Enter your Atlas username: ');
    const password = await question('Enter your Atlas password: ');
    const clusterUrl = await question('Enter your cluster URL (e.g., cluster0.abc123.mongodb.net): ');
    const databaseName = await question('Enter database name (default: task-dashboard): ') || 'task-dashboard';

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

    console.log('\n✅ Atlas connection string created!');
    console.log('='.repeat(50));
    console.log(connectionString);
    console.log('='.repeat(50));
    console.log(`\n📄 .env file created at: ${envPath}`);

    // Test connection option
    const testConnection = await question('\nWould you like to test the connection? (y/n): ');
    if (testConnection.toLowerCase() === 'y') {
      console.log('\n🧪 Testing Atlas connection...');

      try {
        const mongoose = require('mongoose');
        await mongoose.connect(connectionString, {
          useNewUrlParser: true,
          useUnifiedTopology: true,
          serverSelectionTimeoutMS: 10000, // 10 second timeout for Atlas
        });
        console.log('✅ Atlas connection successful!');
        await mongoose.disconnect();
      } catch (error) {
        console.log('❌ Atlas connection failed:', error.message);
        console.log('\n💡 Troubleshooting tips:');
        console.log('1. Check your username and password');
        console.log('2. Verify your cluster URL is correct');
        console.log('3. Make sure your IP is whitelisted in Atlas');
        console.log('4. Check if your Atlas cluster is running');
      }
    }

    console.log('\n🎉 Setup complete! You can now start your server.');

  } catch (error) {
    console.error('❌ Error setting up Atlas connection:', error.message);
  } finally {
    rl.close();
  }
}

setupAtlasConnection();
