# Render.com Environment Variables

## Backend Service Environment Variables

Set these in your Render backend service:

```env
NODE_ENV=production
PORT=10000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/taskmanager
ALLOWED_ORIGINS=https://your-frontend-url.onrender.com,http://localhost:3000
FRONTEND_URL=https://your-frontend-url.onrender.com
MAX_FILE_SIZE=10485760
```

## Frontend Service Environment Variables

Set these in your Render frontend service:

```env
VITE_API_URL=https://your-backend-url.onrender.com/api
```

## Database Setup

1. Create a MongoDB database in Render or use MongoDB Atlas
2. Get the connection string
3. Set MONGODB_URI in your backend service environment variables

## Important Notes

- Replace `your-frontend-url.onrender.com` with your actual frontend URL
- Replace `your-backend-url.onrender.com` with your actual backend URL
- Replace the MongoDB connection string with your actual database URL
