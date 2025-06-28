# MongoDB Connection String Guide

## Connection String Format

```
mongodb://[username:password@]host[:port][/database][?options]
```

## Local MongoDB Connection Strings

### 1. Basic Local Connection (No Authentication)
```
mongodb://localhost:27017/task-dashboard
```

### 2. Local Connection with Custom Port
```
mongodb://localhost:27018/task-dashboard
```

### 3. Local Connection with Authentication
```
mongodb://username:password@localhost:27017/task-dashboard
```

### 4. Local Connection with Authentication and Options
```
mongodb://username:password@localhost:27017/task-dashboard?authSource=admin&retryWrites=true&w=majority
```

## MongoDB Atlas (Cloud) Connection Strings

### 1. Basic Atlas Connection
```
mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority
```

### 2. Atlas Connection with Additional Options
```
mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority&maxPoolSize=10&minPoolSize=5
```

### 3. Atlas Connection with Read Preference
```
mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority&readPreference=secondary
```

## Docker MongoDB Connection Strings

### 1. Basic Docker Connection
```
mongodb://localhost:27017/task-dashboard
```

### 2. Docker with Authentication
```
mongodb://admin:password@localhost:27017/task-dashboard?authSource=admin
```

### 3. Docker Compose Connection
```
mongodb://mongodb:27017/task-dashboard
```

## Connection String Options

### Common Options
- `retryWrites=true` - Enable retryable writes
- `w=majority` - Write concern (majority for durability)
- `maxPoolSize=10` - Maximum connection pool size
- `minPoolSize=5` - Minimum connection pool size
- `authSource=admin` - Authentication database
- `readPreference=secondary` - Read from secondary nodes
- `ssl=true` - Enable SSL/TLS
- `tls=true` - Enable TLS (newer version of SSL)

### Security Options
- `authMechanism=SCRAM-SHA-256` - Authentication mechanism
- `authMechanismProperties=SERVICE_NAME:mongodb` - Service name for GSSAPI
- `tlsAllowInvalidCertificates=true` - Allow invalid certificates (development only)

## Environment Configuration Examples

### .env File Examples

#### Development (Local MongoDB)
```env
# Local MongoDB without authentication
MONGODB_URI=mongodb://localhost:27017/task-dashboard

# Local MongoDB with authentication
MONGODB_URI=mongodb://admin:password@localhost:27017/task-dashboard?authSource=admin

# Docker MongoDB
MONGODB_URI=mongodb://mongodb:27017/task-dashboard
```

#### Production (MongoDB Atlas)
```env
# MongoDB Atlas with authentication
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority

# MongoDB Atlas with additional options
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority&maxPoolSize=10&minPoolSize=5&readPreference=secondary
```

#### Testing Environment
```env
# Test database
MONGODB_URI=mongodb://localhost:27017/task-dashboard-test

# Test database with authentication
MONGODB_URI=mongodb://testuser:testpass@localhost:27017/task-dashboard-test?authSource=admin
```

## Connection String Builder

### Step-by-Step Builder

1. **Protocol**: Choose `mongodb://` for local or `mongodb+srv://` for Atlas
2. **Authentication**: Add `username:password@` if authentication is required
3. **Host**:
   - Local: `localhost` or `127.0.0.1`
   - Atlas: `cluster.mongodb.net`
   - Docker: `mongodb` (service name) or `localhost`
4. **Port**: Usually `27017` (default MongoDB port)
5. **Database**: Your database name (e.g., `task-dashboard`)
6. **Options**: Add query parameters for additional configuration

### Example Builder

```
mongodb+srv://
  myuser:mypassword@
  cluster0.abc123.mongodb.net/
  task-dashboard?
  retryWrites=true&
  w=majority&
  maxPoolSize=10
```

## Security Best Practices

### 1. Use Environment Variables
Never hardcode connection strings in your code:
```javascript
// ❌ Bad
const uri = "mongodb://username:password@localhost:27017/db";

// ✅ Good
const uri = process.env.MONGODB_URI;
```

### 2. Use Strong Passwords
- Minimum 8 characters
- Mix of uppercase, lowercase, numbers, and symbols
- Avoid common words and patterns

### 3. Use Network Security
- Enable IP whitelist in MongoDB Atlas
- Use VPC peering for AWS/GCP
- Use private endpoints when possible

### 4. Use SSL/TLS
Always use encrypted connections in production:
```
mongodb+srv://username:password@cluster.mongodb.net/db?ssl=true&retryWrites=true&w=majority
```

## Troubleshooting Connection Issues

### Common Error Messages

#### Authentication Failed
```
MongoServerError: Authentication failed
```
**Solution**: Check username, password, and authSource

#### Connection Refused
```
MongoServerSelectionError: connect ECONNREFUSED
```
**Solution**: Check if MongoDB is running and port is correct

#### DNS Resolution Failed
```
MongoServerSelectionError: getaddrinfo ENOTFOUND
```
**Solution**: Check hostname and network connectivity

#### SSL/TLS Issues
```
MongoServerSelectionError: SSL handshake failed
```
**Solution**: Check SSL configuration and certificates

### Debug Connection

Enable MongoDB driver debug logging:
```javascript
// In your database connection file
const mongoose = require('mongoose');

// Enable debug mode
mongoose.set('debug', true);

// Connect with detailed logging
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('Connected to MongoDB'))
.catch(err => console.error('MongoDB connection error:', err));
```

## Connection String Examples by Use Case

### Development
```env
MONGODB_URI=mongodb://localhost:27017/task-dashboard-dev
```

### Staging
```env
MONGODB_URI=mongodb+srv://staging_user:staging_pass@cluster.mongodb.net/task-dashboard-staging?retryWrites=true&w=majority
```

### Production
```env
MONGODB_URI=mongodb+srv://prod_user:prod_pass@cluster.mongodb.net/task-dashboard?retryWrites=true&w=majority&maxPoolSize=20&minPoolSize=10&readPreference=secondary
```

### Testing
```env
MONGODB_URI=mongodb://localhost:27017/task-dashboard-test
```

## Quick Setup Commands

### Create .env file
```bash
# Create .env file
cat > .env << EOF
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
MONGODB_URI=mongodb://localhost:27017/task-dashboard
EOF
```

### Test Connection
```bash
# Test MongoDB connection
node -e "
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/task-dashboard')
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch(err => console.error('❌ MongoDB connection failed:', err.message))
  .finally(() => process.exit());
"
```
