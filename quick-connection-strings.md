# 🚀 Quick MongoDB Connection Strings

## 📋 Copy & Paste Ready

### Local Development (No Auth)
```env
MONGODB_URI=mongodb://localhost:27017/task-dashboard
```

### Local Development (With Auth)
```env
MONGODB_URI=mongodb://admin:password@localhost:27017/task-dashboard?authSource=admin
```

### Docker Development
```env
MONGODB_URI=mongodb://mongodb:27017/task-dashboard
```

### MongoDB Atlas (Production)
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority
```

### Test Database
```env
MONGODB_URI=mongodb://localhost:27017/task-dashboard-test
```

## 🔧 Quick Setup Commands

### 1. Create .env file with local MongoDB
```bash
cd task-backend-mcp-node
echo "MONGODB_URI=mongodb://localhost:27017/task-dashboard" > .env
```

### 2. Test connection
```bash
node -e "
const mongoose = require('mongoose');
mongoose.connect('mongodb://localhost:27017/task-dashboard')
  .then(() => console.log('✅ Connected!'))
  .catch(err => console.error('❌ Failed:', err.message))
  .finally(() => process.exit());
"
```

### 3. Run connection generator
```bash
cd task-backend-mcp-node
node scripts/generate-connection-string.js
```

## 🎯 Most Common Use Cases

| Environment | Connection String |
|-------------|------------------|
| **Local Dev** | `mongodb://localhost:27017/task-dashboard` |
| **Docker Dev** | `mongodb://mongodb:27017/task-dashboard` |
| **Atlas Dev** | `mongodb+srv://dev_user:dev_pass@cluster.mongodb.net/task-dashboard-dev?retryWrites=true&w=majority` |
| **Atlas Prod** | `mongodb+srv://prod_user:prod_pass@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority&maxPoolSize=20` |
| **Testing** | `mongodb://localhost:27017/task-dashboard-test` |

## ⚡ Quick Troubleshooting

### Connection Refused
```bash
# Check if MongoDB is running
brew services list | grep mongodb
# or
sudo systemctl status mongod
```

### Authentication Failed
```bash
# Reset MongoDB password
mongo admin --eval "db.changeUserPassword('admin', 'newpassword')"
```

### Test Atlas Connection
```bash
# Test from command line
mongosh "mongodb+srv://cluster.mongodb.net/task-dashboard" --username your_username
```

## 📝 Environment Variables Template

```env
# Server
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:5173

# Database
MONGODB_URI=mongodb://localhost:27017/task-dashboard

# Security
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRE=30d

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```
