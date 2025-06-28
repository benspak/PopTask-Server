# Render.com Deployment Troubleshooting

This guide helps you fix common deployment issues on Render.com.

## 🚨 Common Issues & Solutions

### 1. Build Failures

#### Issue: "Build failed" or "Build timeout"
**Symptoms:**
- Build process fails during npm install
- Build times out after 15 minutes
- Dependencies not found

**Solutions:**
```bash
# 1. Check package.json dependencies
# Ensure all dependencies are in dependencies, not devDependencies for production

# 2. Use npm ci instead of npm install
# Update build command to: npm ci --only=production

# 3. Clear npm cache locally
npm cache clean --force

# 4. Check for large files in repository
# Remove node_modules, dist, build folders from git
```

#### Issue: "Node.js version not supported"
**Symptoms:**
- Build fails with Node.js version error
- "Engine not found" errors

**Solutions:**
```json
// Add to package.json
{
  "engines": {
    "node": ">=18.0.0",
    "npm": ">=8.0.0"
  }
}
```

### 2. Backend Service Issues

#### Issue: "Service failed to start"
**Symptoms:**
- Backend service shows "Failed" status
- Health check fails
- Port binding errors

**Solutions:**
```javascript
// Ensure server.js uses process.env.PORT
const PORT = process.env.PORT || 3001;

// Render uses port 10000, not 3001
// Your app should listen on process.env.PORT
```

#### Issue: "Database connection failed"
**Symptoms:**
- MongoDB connection errors
- "ECONNREFUSED" errors
- Database timeout

**Solutions:**
```env
# Check environment variables
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/taskmanager
NODE_ENV=production
PORT=10000
```

### 3. Frontend Service Issues

#### Issue: "Static site build failed"
**Symptoms:**
- Frontend build fails
- Vite build errors
- Missing dependencies

**Solutions:**
```bash
# 1. Check build command
npm ci && npm run build

# 2. Ensure dist folder is generated
# Check that vite.config.js is correct

# 3. Verify all dependencies are installed
npm install
```

#### Issue: "API calls failing"
**Symptoms:**
- Frontend can't connect to backend
- CORS errors
- 404 errors on API calls

**Solutions:**
```env
# Frontend environment variable
VITE_API_URL=https://your-backend-url.onrender.com/api

# Backend CORS configuration
ALLOWED_ORIGINS=https://your-frontend-url.onrender.com,http://localhost:3000
```

### 4. Environment Variable Issues

#### Issue: "Environment variables not set"
**Symptoms:**
- App crashes on startup
- Database connection fails
- API calls fail

**Solutions:**
```env
# Backend required variables
NODE_ENV=production
PORT=10000
MONGODB_URI=your_mongodb_connection_string
ALLOWED_ORIGINS=https://your-frontend-url.onrender.com
FRONTEND_URL=https://your-frontend-url.onrender.com

# Frontend required variables
VITE_API_URL=https://your-backend-url.onrender.com/api
```

## 🔍 Debug Steps

### 1. Check Build Logs
1. Go to your service in Render dashboard
2. Click "Logs" tab
3. Look for error messages
4. Check build output

### 2. Test Locally
```bash
# Test backend locally
cd task-backend-mcp-node
npm ci --only=production
npm start

# Test frontend locally
cd task-dashboard-vite-chakra
npm ci
npm run build
```

### 3. Check Environment Variables
```bash
# In Render dashboard, verify all variables are set
# Check for typos in URLs
# Ensure MongoDB connection string is correct
```

### 4. Test API Endpoints
```bash
# Test backend health
curl https://your-backend-url.onrender.com/api/health

# Test frontend
curl https://your-frontend-url.onrender.com
```

## 🛠️ Quick Fixes

### Fix 1: Update render.yaml
```yaml
services:
  - type: web
    name: task-dashboard-backend
    env: node
    plan: free
    buildCommand: npm ci --only=production
    startCommand: npm start
    envVars:
      - key: NODE_ENV
        value: production
      - key: PORT
        value: 10000
```

### Fix 2: Update package.json
```json
{
  "scripts": {
    "start": "node server.js",
    "build": "npm ci --only=production"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### Fix 3: Fix CORS Issues
```javascript
// In server.js
const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || [
  'http://localhost:3000',
  'http://localhost:5173'
];

app.use(cors({
  origin: allowedOrigins,
  credentials: true
}));
```

## 📞 Getting Help

### Render Support
- [Render Documentation](https://render.com/docs)
- [Render Community](https://community.render.com)
- [Render Status Page](https://status.render.com)

### Common Error Messages

| Error | Solution |
|-------|----------|
| "Build failed" | Check package.json and dependencies |
| "Service failed to start" | Check PORT and environment variables |
| "Database connection failed" | Verify MONGODB_URI |
| "CORS error" | Update ALLOWED_ORIGINS |
| "404 Not Found" | Check API URL in frontend |

### Emergency Rollback
1. Go to your service in Render
2. Click "Manual Deploy"
3. Select a previous working commit
4. Deploy the rollback

## ✅ Success Checklist

After deployment, verify:
- [ ] Backend health check passes
- [ ] Frontend loads without errors
- [ ] API calls work from frontend
- [ ] File uploads function
- [ ] Database operations work
- [ ] PWA features work
- [ ] HTTPS is enabled
- [ ] Environment variables are set

**If all items are checked, your deployment is successful! 🎉**
