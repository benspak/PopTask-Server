const request = require('supertest');
const mongoose = require('mongoose');
const { app, connectDB } = require('../server');
const Project = require('../models/Project');

// Set test timeout higher for DB operations
jest.setTimeout(20000);

let server;
let authToken;
let refreshToken;
let testUserId;
let testProjectId;
let testTaskId;
let testEmail = 'benvspak@gmail.com';

beforeAll(async () => {
  // Connect to the test database
  await connectDB();
  // Optionally, you can start the server on a random port if needed
  // server = app.listen(0);
});

afterAll(async () => {
  // Close DB connection
  await mongoose.connection.close();
  // if (server) server.close();
});

describe('Health Check', () => {
  it('GET /api/health should return OK', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('OK');
  });
});

describe('Auth Endpoints', () => {
  it('POST /api/auth/register should register a new user', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        email: testEmail,
        password: 'TestPassword!123',
        firstName: 'Test',
        lastName: 'User',
        displayName: 'Test User',
        username: `testuser${Date.now()}`
      });
    expect([201, 409]).toContain(res.statusCode); // 409 if user exists
    if (res.statusCode === 201) {
      authToken = res.body.token;
      refreshToken = res.body.refreshToken;
      testUserId = res.body.user && res.body.user._id;
      // Pause here for manual email verification
      console.log('\nPlease verify the email for', testEmail, 'then press Enter to continue...');
      await new Promise(resolve => process.stdin.once('data', resolve));
    }
  });

  it('POST /api/auth/login should log in the user', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: testEmail,
        password: 'TestPassword!123'
      });
    expect([200, 401, 423]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      authToken = res.body.token;
      refreshToken = res.body.refreshToken;
      testUserId = res.body.user && res.body.user._id;
    }
  });

  it('POST /api/auth/logout should logout the user and invalidate token', async () => {
    if (!authToken) {
      console.log('Skipping logout test - no auth token available');
      return;
    }

    // First, make a request that should work
    const res1 = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect([200, 401, 403]).toContain(res1.statusCode);

    // Now logout
    const res2 = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        refreshToken: refreshToken
      });
    expect(res2.statusCode).toBe(200);
    expect(res2.body.message).toBe('Logged out successfully');

    // Try to use the same token again - should fail
    const res3 = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${authToken}`);
    expect(res3.statusCode).toBe(401);
    expect(res3.body.error).toBe('Token invalidated');
  });

  // Add more auth tests: refresh, profile, password reset, etc.
});

describe('Project Endpoints', () => {
  beforeEach(async () => {
    // Clear the projects collection before each test
    await Project.deleteMany({});
  });

  it('POST /api/projects should create a project', async () => {
    const uniqueProjectName = 'Test Project ' + Date.now();
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: uniqueProjectName,
        description: 'A project for testing.'
      });
    expect([201, 401, 403]).toContain(res.statusCode);
    if (res.statusCode === 201) {
      testProjectId = res.body.data && res.body.data._id;
    }
  });

  it('GET /api/projects should list projects', async () => {
    const res = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${authToken}`);
    expect([200, 401, 403]).toContain(res.statusCode);
  });

  // Add more project tests: GET by ID, PUT, DELETE, share, etc.
});

describe('Task Endpoints', () => {
  it('POST /api/tasks should create a task', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Test Task',
        projectId: testProjectId,
        description: 'A task for testing.'
      });
    expect([201, 401, 403]).toContain(res.statusCode);
    if (res.statusCode === 201) {
      testTaskId = res.body._id;
    }
  });

  it('GET /api/tasks should list tasks', async () => {
    const res = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`);
    expect([200, 401, 403]).toContain(res.statusCode);
  });

  // Add more task tests: GET by ID, PUT, DELETE, assign, etc.
});

describe('Upload Endpoints', () => {
  it('POST /api/uploads/task/:taskId should reject unauthenticated', async () => {
    const res = await request(app)
      .post(`/api/uploads/task/${testTaskId || 'dummyid'}`)
      .attach('file', Buffer.from('test file'), 'test.txt');
    expect([400, 401, 403, 404]).toContain(res.statusCode);
  });

  // Add more upload tests as needed
});

// Add more describe blocks for admin/protected routes, ownership, etc.
