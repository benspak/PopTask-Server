#!/usr/bin/env node

const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('🔗 MongoDB Connection String Generator\n');

function question(prompt) {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function generateConnectionString() {
  try {
    console.log('Choose your MongoDB setup:');
    console.log('1. Local MongoDB (no authentication)');
    console.log('2. Local MongoDB (with authentication)');
    console.log('3. Docker MongoDB');
    console.log('4. MongoDB Atlas (cloud)');
    console.log('5. Test Database');
    console.log('6. Custom configuration\n');

    const choice = await question('Enter your choice (1-6): ');

    let connectionString = '';

    switch (choice) {
      case '1':
        // Local MongoDB (no authentication)
        const localPort = await question('Enter MongoDB port (default: 27017): ') || '27017';
        const localDb = await question('Enter database name (default: task-dashboard): ') || 'task-dashboard';
        connectionString = `mongodb://localhost:${localPort}/${localDb}`;
        break;

      case '2':
        // Local MongoDB (with authentication)
        const authUsername = await question('Enter username: ');
        const authPassword = await question('Enter password: ');
        const authPort = await question('Enter MongoDB port (default: 27017): ') || '27017';
        const authDb = await question('Enter database name (default: task-dashboard): ') || 'task-dashboard';
        const authSource = await question('Enter auth source (default: admin): ') || 'admin';
        connectionString = `mongodb://${authUsername}:${authPassword}@localhost:${authPort}/${authDb}?authSource=${authSource}`;
        break;

      case '3':
        // Docker MongoDB
        const dockerHost = await question('Enter Docker service name (default: mongodb): ') || 'mongodb';
        const dockerPort = await question('Enter MongoDB port (default: 27017): ') || '27017';
        const dockerDb = await question('Enter database name (default: task-dashboard): ') || 'task-dashboard';
        connectionString = `mongodb://${dockerHost}:${dockerPort}/${dockerDb}`;
        break;

      case '4':
        // MongoDB Atlas
        const atlasUsername = await question('Enter Atlas username: ');
        const atlasPassword = await question('Enter Atlas password: ');
        const atlasCluster = await question('Enter cluster URL (e.g., cluster0.abc123.mongodb.net): ');
        const atlasDb = await question('Enter database name (default: task-dashboard): ') || 'task-dashboard';

        console.log('\nChoose connection options:');
        const useRetryWrites = await question('Enable retry writes? (y/n, default: y): ') !== 'n';
        const useMajority = await question('Use write concern majority? (y/n, default: y): ') !== 'n';
        const usePoolSize = await question('Set custom pool size? (y/n, default: n): ') === 'y';

        let options = [];
        if (useRetryWrites) options.push('retryWrites=true');
        if (useMajority) options.push('w=majority');
        if (usePoolSize) {
          const maxPoolSize = await question('Enter max pool size (default: 10): ') || '10';
          const minPoolSize = await question('Enter min pool size (default: 5): ') || '5';
          options.push(`maxPoolSize=${maxPoolSize}`, `minPoolSize=${minPoolSize}`);
        }

        const optionsString = options.length > 0 ? `?${options.join('&')}` : '';
        connectionString = `mongodb+srv://${atlasUsername}:${atlasPassword}@${atlasCluster}/${atlasDb}${optionsString}`;
        break;

      case '5':
        // Test Database
        const testPort = await question('Enter MongoDB port (default: 27017): ') || '27017';
        const testDb = await question('Enter test database name (default: task-dashboard-test): ') || 'task-dashboard-test';
        connectionString = `mongodb://localhost:${testPort}/${testDb}`;
        break;

      case '6':
        // Custom configuration
        const protocol = await question('Enter protocol (mongodb:// or mongodb+srv://): ');
        const customAuth = await question('Include authentication? (y/n): ') === 'y';
        let authPart = '';
        if (customAuth) {
          const username = await question('Enter username: ');
          const password = await question('Enter password: ');
          authPart = `${username}:${password}@`;
        }
        const host = await question('Enter host: ');
        const port = await question('Enter port (optional): ');
        const db = await question('Enter database name: ');
        const customOptions = await question('Enter custom options (optional, e.g., retryWrites=true&w=majority): ');

        const portPart = port ? `:${port}` : '';
        const optionsPart = customOptions ? `?${customOptions}` : '';
        connectionString = `${protocol}${authPart}${host}${portPart}/${db}${optionsPart}`;
        break;

      default:
        console.log('❌ Invalid choice. Please run the script again.');
        rl.close();
        return;
    }

    console.log('\n✅ Generated Connection String:');
    console.log('='.repeat(50));
    console.log(connectionString);
    console.log('='.repeat(50));

    // Generate .env file content
    const envContent = `# Server Configuration
PORT=3001
NODE_ENV=development

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# MongoDB Connection String
MONGODB_URI=${connectionString}

# Optional: Authentication (for future use)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRE=30d

# Optional: Rate limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100`;

    console.log('\n📄 .env file content:');
    console.log('='.repeat(50));
    console.log(envContent);
    console.log('='.repeat(50));

    // Test connection option
    const testConnection = await question('\nWould you like to test the connection? (y/n): ');
    if (testConnection.toLowerCase() === 'y') {
      console.log('\n🧪 Testing connection...');

      // Note: This would require mongoose to be installed
      try {
        const mongoose = require('mongoose');
        await mongoose.connect(connectionString, {
          useNewUrlParser: true,
          useUnifiedTopology: true,
        });
        console.log('✅ Connection successful!');
        await mongoose.disconnect();
      } catch (error) {
        console.log('❌ Connection failed:', error.message);
        console.log('💡 Make sure MongoDB is running and the connection string is correct.');
      }
    }

    console.log('\n🎉 Connection string generated successfully!');
    console.log('📝 Copy the .env content above to your .env file.');

  } catch (error) {
    console.error('❌ Error generating connection string:', error.message);
  } finally {
    rl.close();
  }
}

generateConnectionString();
