# Render.com Deployment Guide

This guide will help you deploy your Task Dashboard to Render.com without Docker.

## 🚀 Quick Deploy with Blueprint

### Option 1: One-Click Deploy (Recommended)

1. **Fork this repository** to your GitHub account
2. **Connect to Render.com** and create a new Blueprint
3. **Select your forked repository**
4. **Render will automatically detect** the `render.yaml` file
5. **Deploy** - Render will create both services and database

### Option 2: Manual Deployment

## 📋 Prerequisites

- GitHub repository with your code
- Render.com account
- MongoDB Atlas account (optional, can use Render's MongoDB)

## 🗄️ Step 1: Set Up Database

### Option A: Use Render's MongoDB (Recommended)
1. Go to Render Dashboard
2. Click "New" → "Redis & PostgreSQL"
3. Select "MongoDB"
4. Choose "Free" plan
5. Name it `task-dashboard-mongodb`
6. Note the connection string

### Option B: Use MongoDB Atlas
1. Create MongoDB Atlas account
2. Create a new cluster
3. Get your connection string
4. Format: `mongodb+srv://username:password@cluster.mongodb.net/taskmanager`

## 🔧 Step 2: Deploy Backend

1. **Create Web Service**
   - Go to Render Dashboard
   - Click "New" → "Web Service"
   - Connect your GitHub repository

2. **Configure Backend Service**
   ```
   Name: task-dashboard-backend
   Environment: Node
   Build Command: npm ci --only=production
   Start Command: npm start
   ```

3. **Set Environment Variables**
   ```
   NODE_ENV=production
   PORT=10000
   MONGODB_URI=your_mongodb_connection_string
   ALLOWED_ORIGINS=https://your-frontend-url.onrender.com,http://localhost:3000
   FRONTEND_URL=https://your-frontend-url.onrender.com
   MAX_FILE_SIZE=10485760
   ```

4. **Deploy**
   - Click "Create Web Service"
   - Wait for build to complete

## 🎨 Step 3: Deploy Frontend

1. **Create Static Site**
   - Go to Render Dashboard
   - Click "New" → "Static Site"
   - Connect your GitHub repository

2. **Configure Frontend Service**
   ```
   Name: task-dashboard-frontend
   Build Command: npm ci && npm run build
   Publish Directory: dist
   ```

3. **Set Environment Variables**
   ```
   VITE_API_URL=https://your-backend-url.onrender.com/api
   ```

4. **Configure Routes**
   - Add a rewrite rule:
     - Source: `/*`
     - Destination: `/index.html`

5. **Deploy**
   - Click "Create Static Site"
   - Wait for build to complete

## ⚙️ Environment Configuration

### Backend Environment Variables
```env
NODE_ENV=production
PORT=10000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/taskmanager
ALLOWED_ORIGINS=https://task-dashboard-frontend.onrender.com,http://localhost:3000
FRONTEND_URL=https://task-dashboard-frontend.onrender.com
MAX_FILE_SIZE=10485760
```

### Frontend Environment Variables
```env
VITE_API_URL=https://task-dashboard-backend.onrender.com/api
```

## 🔍 Troubleshooting

### Common Issues

#### Build Failures
1. **Node.js Version**: Ensure you're using Node.js 18+
2. **Dependencies**: Check that all dependencies are in `package.json`
3. **Build Scripts**: Verify build commands are correct

#### Backend Issues
1. **Port Configuration**: Render uses port 10000, not 3001
2. **Database Connection**: Check MongoDB connection string
3. **CORS Errors**: Verify ALLOWED_ORIGINS includes your frontend URL

#### Frontend Issues
1. **API URL**: Ensure VITE_API_URL points to your backend
2. **Build Output**: Check that `dist` folder is generated
3. **Routing**: Configure SPA routing with rewrite rules

### Debug Steps

1. **Check Build Logs**
   - Go to your service in Render
   - Click "Logs" tab
   - Look for error messages

2. **Test API Endpoints**
   ```bash
   curl https://your-backend-url.onrender.com/api/health
   ```

3. **Check Environment Variables**
   - Verify all variables are set correctly
   - Check for typos in URLs

## 🔄 Continuous Deployment

### Automatic Deploys
- Render automatically deploys when you push to your main branch
- You can configure branch-specific deployments

### Manual Deploys
- Go to your service dashboard
- Click "Manual Deploy"
- Select branch and commit

## 📊 Monitoring

### Health Checks
- Backend: `https://your-backend-url.onrender.com/api/health`
- Frontend: Your frontend URL should load without errors

### Logs
- Access logs from Render dashboard
- Monitor for errors and performance issues

## 🔒 Security

### HTTPS
- Render provides free SSL certificates
- All traffic is automatically encrypted

### Environment Variables
- Never commit sensitive data to your repository
- Use Render's environment variable system

## 💰 Cost Optimization

### Free Tier Limits
- **Web Services**: 750 hours/month
- **Static Sites**: Unlimited
- **Databases**: 90 days free trial

### Scaling
- Upgrade to paid plans for more resources
- Consider using CDN for static assets

## 🆘 Support

### Render Support
- [Render Documentation](https://render.com/docs)
- [Render Community](https://community.render.com)

### Application Issues
- Check the [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md)
- Review [README.md](README.md) for setup instructions

---

## ✅ Deployment Checklist

- [ ] Database created and configured
- [ ] Backend deployed and healthy
- [ ] Frontend deployed and accessible
- [ ] Environment variables set correctly
- [ ] CORS configured properly
- [ ] API endpoints responding
- [ ] File uploads working
- [ ] PWA features functional

**Your Task Dashboard is now live on Render.com! 🎉**
