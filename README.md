# Task Dashboard Backend

A Node.js/Express backend for the Task Dashboard application with MCP integration.

## Features

- RESTful API for task management
- Project management endpoints
- CORS enabled for frontend integration
- In-memory storage (ready for database integration)
- Health check endpoint
- Error handling middleware

## Setup

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory:
```env
PORT=3001
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
```

3. Start the development server:
```bash
npm run dev
```

4. Start the production server:
```bash
npm start
```

## API Endpoints

### Tasks
- `GET /api/tasks` - Get all tasks (with optional filtering)
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `PATCH /api/tasks/:id/toggle` - Toggle task completion

### Projects
- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get project by ID
- `POST /api/projects` - Create new project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Health Check
- `GET /api/health` - Server health status

## Query Parameters

### Tasks Filtering
- `?project=marketing` - Filter by project
- `?tag=analytics` - Filter by tag
- `?completed=true` - Filter by completion status
- `?search=keyword` - Search in title and description

## Data Structure

### Task Object
```json
{
  "id": "uuid",
  "title": "Task title",
  "description": "Task description",
  "dueDate": "2024-01-15",
  "project": "marketing",
  "tags": ["analytics", "reporting"],
  "completed": false,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "updatedAt": "2024-01-01T00:00:00.000Z"
}
```

### Project Object
```json
{
  "id": "marketing",
  "name": "Marketing",
  "description": "Campaign management & analytics",
  "color": "#3182CE",
  "createdAt": "2024-01-01T00:00:00.000Z"
}
```

## Development

The server runs on port 3001 by default. Make sure your frontend is configured to connect to `http://localhost:3001/api/`.

## Production

For production deployment:
1. Set `NODE_ENV=production`
2. Configure a proper database
3. Set up environment variables
4. Use a process manager like PM2
