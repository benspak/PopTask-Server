const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const Project = require('../models/Project');
const User = require('../models/User');
const Client = require('../models/Client');

describe('Project Client Persistence', () => {
  let testUser;
  let testClient;
  let testProject;
  let authToken;

  beforeAll(async () => {
    // Create test user
    testUser = new User({
      email: 'test@example.com',
      password: 'password123',
      firstName: 'Test',
      lastName: 'User',
      username: 'testuser'
    });
    await testUser.save();

    // Create test client
    testClient = new Client({
      name: 'Test Client',
      email: 'client@example.com',
      company: 'Test Company',
      createdBy: testUser._id
    });
    await testClient.save();

    // Login to get auth token
    const loginResponse = await request(app)
      .post('/auth/login')
      .send({
        email: 'test@example.com',
        password: 'password123'
      });

    authToken = loginResponse.body.token;
  });

  beforeEach(async () => {
    // Create a test project with a client
    testProject = new Project({
      userId: testUser._id,
      name: 'Test Project',
      description: 'Test Description',
      clientId: testClient._id
    });
    await testProject.save();
  });

  afterEach(async () => {
    // Clean up test project
    await Project.findByIdAndDelete(testProject._id);
  });

  afterAll(async () => {
    // Clean up test data
    await User.findByIdAndDelete(testUser._id);
    await Client.findByIdAndDelete(testClient._id);
    await mongoose.connection.close();
  });

  test('should persist client when updating project with valid clientId', async () => {
    const response = await request(app)
      .put(`/projects/${testProject._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Updated Project',
        clientId: testClient._id.toString()
      });

    expect(response.status).toBe(200);
    expect(response.body.data.clientId).toBe(testClient._id.toString());
  });

  test('should set clientId to null when updating project with empty string', async () => {
    const response = await request(app)
      .put(`/projects/${testProject._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Updated Project',
        clientId: ''
      });

    expect(response.status).toBe(200);
    expect(response.body.data.clientId).toBeNull();
  });

  test('should set clientId to null when updating project with null', async () => {
    const response = await request(app)
      .put(`/projects/${testProject._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Updated Project',
        clientId: null
      });

    expect(response.status).toBe(200);
    expect(response.body.data.clientId).toBeNull();
  });

  test('should not update clientId when clientId is not provided', async () => {
    const response = await request(app)
      .put(`/projects/${testProject._id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'Updated Project'
        // clientId not provided
      });

    expect(response.status).toBe(200);
    expect(response.body.data.clientId).toBe(testClient._id.toString());
  });

  test('should create project with null clientId when empty string is provided', async () => {
    const response = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'New Project',
        description: 'New Description',
        clientId: ''
      });

    expect(response.status).toBe(201);
    expect(response.body.data.clientId).toBeNull();
  });

  test('should create project with null clientId when null is provided', async () => {
    const response = await request(app)
      .post('/projects')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        name: 'New Project',
        description: 'New Description',
        clientId: null
      });

    expect(response.status).toBe(201);
    expect(response.body.data.clientId).toBeNull();
  });
});
