# PopTask Authentication System

This document describes the comprehensive authentication system implemented for PopTask, including user management, security features, and API endpoints.

## Features

### User Types
- **Basic Users**: Full CRUD control over their own tasks, projects, and user account
- **Pro Users**: Same features as basic users (reserved for future premium features)
- **Admin Users**: Can view all tasks, projects, and users (read-only access for auditing)

### Security Features
- **Password Requirements**: Minimum 12 characters with uppercase, lowercase, and special character
- **JWT Authentication**: Industry-standard JWT tokens with 15-minute expiration
- **Refresh Tokens**: 7-day refresh tokens for seamless user experience
- **Email Verification**: Required for all features except basic account management
- **Account Locking**: Automatic account lock after 5 failed login attempts (2-hour lock)
- **Rate Limiting**: Protection against brute force attacks
- **Password Hashing**: bcrypt with 12 salt rounds

### Sharing & Collaboration
- **Task Sharing**: Share tasks with specific users via email
- **Project Sharing**: Share projects with specific users via email
- **Permission Levels**: Read-only and editable permissions
- **Access Control**: Task/project owners control who can edit shared content

## API Endpoints

### Authentication Endpoints

#### Registration
```
POST /api/auth/register
```
**Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!",
  "firstName": "John",
  "lastName": "Doe",
  "displayName": "John Doe",
  "username": "johndoe"
}
```

#### Login
```
POST /api/auth/login
```
**Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePassword123!"
}
```

#### Refresh Token
```
POST /api/auth/refresh
```
**Body:**
```json
{
  "refreshToken": "your-refresh-token"
}
```

#### Get Current User
```
GET /api/auth/me
```
**Headers:** `Authorization: Bearer <token>`

#### Update Profile
```
PUT /api/auth/profile
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "firstName": "John",
  "lastName": "Smith",
  "displayName": "John Smith",
  "username": "johnsmith",
  "biography": "My bio",
  "profilePicture": "https://example.com/avatar.jpg"
}
```

#### Change Password
```
PUT /api/auth/change-password
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "currentPassword": "OldPassword123!",
  "newPassword": "NewPassword123!"
}
```

### Email Verification

#### Verify Email
```
POST /api/auth/verify-email
```
**Body:**
```json
{
  "token": "verification-token"
}
```

#### Resend Verification
```
POST /api/auth/resend-verification
```
**Body:**
```json
{
  "email": "user@example.com"
}
```

### Password Reset

#### Request Password Reset
```
POST /api/auth/forgot-password
```
**Body:**
```json
{
  "email": "user@example.com"
}
```

#### Reset Password
```
POST /api/auth/reset-password
```
**Body:**
```json
{
  "token": "reset-token",
  "newPassword": "NewPassword123!"
}
```

### Admin Endpoints

#### Get All Users (Admin Only)
```
GET /api/auth/users?page=1&limit=10&search=john&userType=basic
```
**Headers:** `Authorization: Bearer <admin-token>`

#### Delete User (Admin Only)
```
DELETE /api/auth/users/:id
```
**Headers:** `Authorization: Bearer <admin-token>`

#### Update User Status (Admin Only)
```
PUT /api/auth/users/:id/status
```
**Headers:** `Authorization: Bearer <admin-token>`
**Body:**
```json
{
  "isActive": false
}
```

### Task Endpoints (Updated with Authentication)

#### Get User's Tasks
```
GET /api/tasks
```
**Headers:** `Authorization: Bearer <token>`

#### Create Task
```
POST /api/tasks
```
**Headers:** `Authorization: Bearer <token>`

#### Update Task
```
PUT /api/tasks/:id
```
**Headers:** `Authorization: Bearer <token>`

#### Share Task
```
POST /api/tasks/:id/share
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "permission": "editable",
  "email": "collaborator@example.com"
}
```

#### Add User Access to Shared Task
```
POST /api/tasks/:id/share/add-user
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "email": "user@example.com",
  "permission": "readonly"
}
```

#### Remove User Access from Shared Task
```
DELETE /api/tasks/:id/share/remove-user
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "email": "user@example.com"
}
```

### Project Endpoints (Updated with Authentication)

#### Get User's Projects
```
GET /api/projects
```
**Headers:** `Authorization: Bearer <token>`

#### Create Project
```
POST /api/projects
```
**Headers:** `Authorization: Bearer <token>`

#### Share Project
```
POST /api/projects/:id/share
```
**Headers:** `Authorization: Bearer <token>`
**Body:**
```json
{
  "permission": "editable",
  "email": "collaborator@example.com"
}
```

## Environment Variables

Add these to your `.env` file:

```env
# Authentication
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Email Configuration (for verification and password reset)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
EMAIL_FROM=PopTask <noreply@poptask.me>

# Frontend URL (for email links)
FRONTEND_URL=http://localhost:5173
```

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment
Copy `env.example` to `.env` and configure:
- MongoDB connection string
- JWT secret (generate a strong random string)
- Email settings for verification emails
- Frontend URL

### 3. Seed Admin User
```bash
npm run seed:admin
```

This creates an admin user with:
- Email: `admin@poptask.me`
- Password: `AdminPassword123!`
- Username: `admin`

### 4. Start the Server
```bash
npm run dev
```

## User Flow

### Registration Flow
1. User registers with email, password, and profile info
2. System sends verification email
3. User clicks verification link
4. User can now access all features

### Login Flow
1. User provides email and password
2. System validates credentials and account status
3. System returns JWT token and refresh token
4. Frontend stores tokens securely

### Password Reset Flow
1. User requests password reset
2. System sends reset email with token
3. User clicks reset link and sets new password
4. User can login with new password

### Sharing Flow
1. Task/project owner creates share link
2. Owner can add specific users by email
3. Shared users receive access based on permissions
4. Users can view/edit based on their permission level

## Security Considerations

### JWT Security
- Tokens expire after 15 minutes
- Refresh tokens expire after 7 days
- Tokens include issuer and audience claims
- Secure token storage required on frontend

### Password Security
- Minimum 12 characters
- Must include uppercase, lowercase, and special character
- bcrypt hashing with 12 salt rounds
- Account locking after failed attempts

### Email Security
- Verification required for sensitive operations
- Password reset tokens expire after 1 hour
- Rate limiting on email endpoints

### Access Control
- Users can only access their own content
- Admins can view but not modify user content
- Shared content requires explicit permission
- Email verification required for editing shared content

## Error Handling

The API returns consistent error responses:

```json
{
  "error": "Error Type",
  "message": "User-friendly error message",
  "details": [] // Validation errors (if applicable)
}
```

Common error codes:
- `400`: Bad Request (validation errors)
- `401`: Unauthorized (authentication required)
- `403`: Forbidden (insufficient permissions)
- `404`: Not Found
- `409`: Conflict (duplicate entry)
- `423`: Locked (account locked)
- `500`: Server Error

## Testing

### Test Admin Login
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@poptask.me",
    "password": "AdminPassword123!"
  }'
```

### Test User Registration
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "firstName": "Test",
    "lastName": "User",
    "displayName": "Test User",
    "username": "testuser"
  }'
```

## Next Steps

1. **Frontend Integration**: Update frontend to use authentication endpoints
2. **Email Service**: Configure production email service (SendGrid, AWS SES, etc.)
3. **Monitoring**: Add logging and monitoring for security events
4. **Testing**: Implement comprehensive test suite
5. **Documentation**: Create API documentation with Swagger/OpenAPI
