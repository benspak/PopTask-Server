# PopTask Backend API

A production-ready Node.js/Express backend for the PopTask application with MongoDB integration, comprehensive JWT authentication, user management, file upload capabilities, and sharing features.

## 💰 Business Value

**Target Market**: SaaS productivity platform serving SMBs and freelancers
**Revenue Potential**: $20M+ ARR by 2050 through scalable subscription model
**Value Delivered**: 10x ROI through time savings and team collaboration
**Key Features**: User authentication, task sharing, project management, file storage

## 🚀 Features

- **RESTful API** for task, project, and user management
- **Comprehensive Authentication** with JWT, refresh tokens, email verification, and account locking
- **User Management** with registration, login, password reset, and profile management
- **MongoDB Integration** with Mongoose ODM
- **File Upload System** with GridFS storage (10MB limit)
- **Task & Project Sharing** with permission-based access control
- **CORS Configuration** for cross-origin requests
- **Security Headers** with Helmet.js
- **Rate Limiting** on authentication endpoints
- **Health Monitoring** with detailed status endpoints
- **Production Logging** with Morgan
- **Input Validation** with express-validator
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

# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Email Configuration (for verification and password reset)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=PopTask <noreply@poptask.me>
```

#### Optional Variables
```env
# Security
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
pm2 start server.js --name "poptask-backend"

# Or start directly
npm start
```

## 🐳 Docker Deployment

### Build and Run
```bash
# Build the image
docker build -t poptask-backend .

# Run with environment file
docker run -d \
  --name poptask-backend \
  -p 3001:3001 \
  --env-file .env \
  poptask-backend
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

### Authentication
- `POST /api/auth/register` - User registration with email verification
- `POST /api/auth/login` - User login with JWT tokens
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/verify-email` - Email verification
- `POST /api/auth/forgot-password` - Password reset request
- `POST /api/auth/reset-password` - Password reset
- `GET /api/auth/me` - Get current user profile
- `PUT /api/auth/profile` - Update user profile
- `PUT /api/auth/change-password` - Change password

### Tasks
- `GET /api/tasks` - Get all tasks (with filtering)
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `PATCH /api/tasks/:id/toggle` - Toggle completion
- `POST /api/tasks/:id/share` - Share task with user
- `POST /api/tasks/:id/share/add-user` - Add user to shared task
- `DELETE /api/tasks/:id/share/remove-user` - Remove user from shared task

### Projects
- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get project by ID
- `POST /api/projects` - Create new project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/share` - Share project with user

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

### User Schema
```javascript
{
  email: String (required, unique),
  username: String (required, unique),
  password: String (hashed with bcrypt),
  firstName: String (required),
  lastName: String (required),
  displayName: String (required),
  biography: String,
  profilePicture: String,
  isEmailVerified: Boolean (default: false),
  emailVerificationToken: String,
  passwordResetToken: String,
  passwordResetExpires: Date,
  isLocked: Boolean (default: false),
  failedLoginAttempts: Number (default: 0),
  lockUntil: Date,
  role: String (enum: ['user', 'admin'], default: 'user'),
  createdAt: Date,
  updatedAt: Date
}
```

### Task Schema
```javascript
{
  title: String (required),
  description: String,
  dueDate: Date,
  project: String,
  tags: [String] (max 3),
  completed: Boolean (default: false),
  userId: ObjectId (ref: 'User'),
  sharedWith: [{
    userId: ObjectId (ref: 'User'),
    permission: String (enum: ['readonly', 'editable']),
    addedAt: Date
  }],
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
  userId: ObjectId (ref: 'User'),
  sharedWith: [{
    userId: ObjectId (ref: 'User'),
    permission: String (enum: ['readonly', 'editable']),
    addedAt: Date
  }],
  createdAt: Date
}
```

## 🔒 Security Features

### Implemented Security
- **JWT Authentication** - Secure token-based authentication with 15-minute expiration
- **Refresh Tokens** - 7-day refresh tokens for seamless user experience
- **Password Hashing** - bcryptjs with 12 salt rounds
- **Email Verification** - Required email verification for new accounts
- **Password Reset** - Secure password reset via email with 1-hour token expiration
- **Account Locking** - Automatic account locking after 5 failed login attempts (2-hour lock)
- **Rate Limiting** - Protection against brute force attacks
- **Helmet.js** - Security headers
- **CORS** - Cross-origin resource sharing
- **Input Validation** - Request sanitization with express-validator
- **File Upload Limits** - Size and type restrictions (10MB max)
- **Error Handling** - No sensitive data exposure
- **Password Requirements** - Minimum 12 characters with uppercase, lowercase, and special character

### Production Security Checklist
- [x] Use HTTPS in production
- [x] Configure CORS origins
- [x] Use environment variables
- [x] Implement security headers
- [x] Add input validation
- [x] Secure file uploads
- [x] Add rate limiting
- [x] Implement authentication
- [x] Add email verification
- [x] Add password reset functionality
- [x] Add account locking
- [x] Add password strength requirements
- [ ] Add request logging
- [ ] Add API documentation

## 🧪 Testing

### Run Tests
```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

### Test Coverage
- Unit tests for models
- Integration tests for routes
- Authentication tests
- File upload tests
- Sharing functionality tests

## 📈 Monitoring & Logging

### Health Checks
- Database connection status
- Server uptime
- Memory usage
- Response times

### Logging
- HTTP request logging with Morgan
- Error logging to console
- Production: Configure external logging service

## 🔧 Development Scripts

### Available Scripts
```bash
npm start              # Start production server
npm run dev            # Start development server with nodemon
npm test               # Run tests
npm run test:watch     # Run tests in watch mode
npm run test:coverage  # Run tests with coverage
npm run lint           # Run ESLint
npm run lint:fix       # Fix ESLint issues
npm run format         # Format code with Prettier
npm run seed           # Seed database with test data
npm run seed:admin     # Create admin user
npm run health         # Check server health
```

## 🗄️ Database Management

### Seeding
```bash
# Seed database with test data
npm run seed

# Create admin user
npm run seed:admin
```

### Backup & Restore
```bash
# Backup database
npm run backup

# Restore database
npm run restore
```

## 🚀 Deployment

### Environment Setup
1. Set `NODE_ENV=production`
2. Configure MongoDB connection string
3. Set CORS origins
4. Configure JWT secrets
5. Set up email service credentials (Resend recommended)

### Platform Deployment
- **Render.com**: Web Service deployment
- **Vercel**: Serverless deployment
- **Railway**: Container deployment
- **Heroku**: Container deployment

See the main [DEPLOYMENT.md](../DEPLOYMENT.md) for detailed instructions.

## 📚 API Documentation

### Authentication Flow
1. User registers with email/password
2. Verification email sent automatically
3. User verifies email
4. User can login and receive JWT tokens
5. Refresh tokens used for session management
6. Account locked after 5 failed attempts

### Error Responses
All endpoints return consistent error responses:
```javascript
{
  error: "Error Type",
  message: "User-friendly error message",
  details: [] // Optional validation details
}
```

### Success Responses
```javascript
{
  message: "Success message",
  data: {}, // Response data
  token: "jwt-token", // For auth endpoints
  refreshToken: "refresh-token" // For auth endpoints
}
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Built with ❤️ for productive task management**

*PopTask Backend - Powering productivity since 2025*
