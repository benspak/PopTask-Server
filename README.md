# Task Dashboard Backend API

A production-ready Node.js/Express backend for the Task Dashboard application with MongoDB integration and file upload capabilities.

## 🚀 Features

- **RESTful API** for task and project management
- **MongoDB Integration** with Mongoose ODM
- **File Upload System** with GridFS storage
- **CORS Configuration** for cross-origin requests
- **Security Headers** with Helmet.js
- **Health Monitoring** with detailed status endpoints
- **Production Logging** with Morgan
- **Docker Support** with multi-stage builds
- **Environment Configuration** for flexible deployment

## 📋 Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- npm or yarn

## ⚙️ Configuration

### Environment Variables

Copy the example environment file and configure it:

```bash
cp env.example .env
```

#### Required Variables
```env
# Server Configuration
PORT=3001
NODE_ENV=production

# Database
MONGODB_URI=mongodb://localhost:27017/taskmanager

# CORS
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
FRONTEND_URL=https://yourdomain.com

# File Upload
MAX_FILE_SIZE=10485760
```

#### Optional Variables
```env
# Security
JWT_SECRET=your-jwt-secret-here
SESSION_SECRET=your-session-secret-here

# Logging
LOG_LEVEL=info
```

## 🛠️ Installation

### Development Setup
```bash
# Install dependencies
npm install

# Start development server with nodemon
npm run dev

# Start production server
npm start
```

### Production Setup
```bash
# Install production dependencies only
npm ci --only=production

# Start with PM2
pm2 start server.js --name "task-dashboard-backend"

# Or start directly
npm start
```

## 🐳 Docker Deployment

### Build and Run
```bash
# Build the image
docker build -t task-dashboard-backend .

# Run with environment file
docker run -d \
  --name task-dashboard-backend \
  -p 3001:3001 \
  --env-file .env \
  task-dashboard-backend
```

### Docker Compose
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

## 📡 API Endpoints

### Health Check
- `GET /api/health` - Server and database status

### Tasks
- `GET /api/tasks` - Get all tasks (with filtering)
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `PATCH /api/tasks/:id/toggle` - Toggle completion

### Projects
- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get project by ID
- `POST /api/projects` - Create new project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### File Uploads
- `POST /api/uploads/task/:taskId` - Upload file to task
- `DELETE /api/uploads/task/:taskId/file/:filename` - Delete file
- `GET /api/uploads/files/:filename` - Download file

## 🔍 Query Parameters

### Task Filtering
- `?project=marketing` - Filter by project
- `?tag=analytics` - Filter by tag
- `?completed=true` - Filter by completion status
- `?search=keyword` - Search in title and description

## 📊 Data Models

### Task Schema
```javascript
{
  title: String (required),
  description: String,
  dueDate: Date,
  project: String,
  tags: [String] (max 3),
  completed: Boolean (default: false),
  attachments: [{
    filename: String,
    originalName: String,
    mimetype: String,
    size: Number,
    data: Buffer,
    md5: String
  }],
  createdAt: Date,
  updatedAt: Date
}
```

### Project Schema
```javascript
{
  id: String (required, unique),
  name: String (required),
  description: String,
  color: String,
  createdAt: Date
}
```

## 🔒 Security Features

### Implemented Security
- **Helmet.js** - Security headers
- **CORS** - Cross-origin resource sharing
- **Input Validation** - Request sanitization
- **File Upload Limits** - Size and type restrictions
- **Error Handling** - No sensitive data exposure

### Production Security Checklist
- [x] Use HTTPS in production
- [x] Configure CORS origins
- [x] Use environment variables
- [x] Implement security headers
- [x] Add input validation
- [x] Secure file uploads
- [ ] Add rate limiting
- [ ] Implement authentication
- [ ] Add request logging

## 📈 Monitoring & Health

### Health Check Response
```json
{
  "status": "OK",
  "message": "Task Dashboard Backend is running",
  "database": "connected",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "uptime": 3600,
  "version": "1.0.0"
}
```

### Logging
- **HTTP Requests**: Morgan combined format
- **Errors**: Console and file logging
- **Database**: Connection status monitoring

## 🧪 Testing

### Run Tests
```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Coverage report
npm run test:coverage
```

### API Testing
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Test task creation
curl -X POST http://localhost:3001/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Test Task","project":"general"}'
```

## 🔄 Database Management

### Backup
```bash
# MongoDB backup
mongodump --uri="mongodb://localhost:27017/taskmanager" --out=./backup

# Restore
mongorestore --uri="mongodb://localhost:27017/taskmanager" ./backup
```

### Migration
```bash
# Run database migrations
npm run migrate

# Seed initial data
npm run seed
```

## 🆘 Troubleshooting

### Common Issues

#### Connection Refused
```bash
# Check if MongoDB is running
mongosh --eval "db.adminCommand('ping')"

# Check server logs
pm2 logs task-dashboard-backend
```

#### CORS Errors
- Verify `ALLOWED_ORIGINS` in environment
- Check frontend URL configuration
- Ensure HTTPS in production

#### File Upload Issues
- Check `MAX_FILE_SIZE` setting
- Verify MongoDB connection
- Check available disk space

### Debug Mode
```bash
# Enable debug logging
DEBUG=* npm start

# Check environment variables
node -e "console.log(process.env)"
```

## 📄 License

MIT License - see LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

---

**Built with ❤️ for productive task management**
