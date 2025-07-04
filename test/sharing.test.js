const request = require('supertest');
const mongoose = require('mongoose');
const { app, connectDB } = require('../server');
const Task = require('../models/Task');

describe('Task Sharing API', () => {
  let testTask;

  beforeAll(async () => {
    // Connect to the test database
    await connectDB();

    // Create a test task
    testTask = new Task({
      title: 'Test Task for Sharing',
      description: 'This is a test task to verify sharing functionality',
      dueDate: '2024-12-31',
      project: 'Test Project',
      tags: ['test', 'sharing'],
      completed: false,
      priority: 'medium'
    });
    await testTask.save();
  });

  afterAll(async () => {
    // Clean up test data
    await Task.findByIdAndDelete(testTask._id);
    await mongoose.connection.close();
  });

  describe('POST /api/tasks/:id/share', () => {
    it('should create a share link for a task', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTask._id}/share`)
        .send({ permission: 'readonly' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.shareUrl).toBeDefined();
      expect(response.body.data.shareToken).toBeDefined();
      expect(response.body.data.sharePermission).toBe('readonly');
      expect(response.body.data.isShared).toBe(true);
      expect(response.body.data.shareCreatedAt).toBeDefined();
      expect(response.body.data.shareExpiresAt).toBeDefined();

      // Verify the task was updated in the database
      const updatedTask = await Task.findById(testTask._id);
      expect(updatedTask.isShared).toBe(true);
      expect(updatedTask.shareToken).toBeDefined();
      expect(updatedTask.sharePermission).toBe('readonly');
    });

    it('should create an editable share link', async () => {
      const response = await request(app)
        .post(`/api/tasks/${testTask._id}/share`)
        .send({ permission: 'editable' })
        .expect(200);

      expect(response.body.data.sharePermission).toBe('editable');
    });

    it('should return 400 for invalid permission', async () => {
      await request(app)
        .post(`/api/tasks/${testTask._id}/share`)
        .send({ permission: 'invalid' })
        .expect(400);
    });

    it('should return 404 for non-existent task', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      await request(app)
        .post(`/api/tasks/${fakeId}/share`)
        .send({ permission: 'readonly' })
        .expect(404);
    });
  });

  describe('GET /api/tasks/shared/:token', () => {
    let shareToken;

    beforeEach(async () => {
      // Create a share link first
      const shareResponse = await request(app)
        .post(`/api/tasks/${testTask._id}/share`)
        .send({ permission: 'readonly' });

      shareToken = shareResponse.body.data.shareToken;
    });

    it('should retrieve a shared task by token', async () => {
      const response = await request(app)
        .get(`/api/tasks/shared/${shareToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe(testTask.title);
      expect(response.body.data.description).toBe(testTask.description);
      expect(response.body.data.sharePermission).toBe('readonly');
      expect(response.body.data.shareStats.viewCount).toBe(1); // Should increment view count
    });

    it('should return 404 for invalid token', async () => {
      await request(app)
        .get('/api/tasks/shared/invalidtoken')
        .expect(404);
    });

    it('should increment view count on each access', async () => {
      // Access the shared task multiple times
      await request(app).get(`/api/tasks/shared/${shareToken}`);
      await request(app).get(`/api/tasks/shared/${shareToken}`);

      const response = await request(app)
        .get(`/api/tasks/shared/${shareToken}`)
        .expect(200);

      expect(response.body.data.shareStats.viewCount).toBe(3);
    });
  });

  describe('DELETE /api/tasks/:id/share', () => {
    it('should disable sharing for a task', async () => {
      // First create a share link
      const shareResponse = await request(app)
        .post(`/api/tasks/${testTask._id}/share`)
        .send({ permission: 'readonly' });

      const shareToken = shareResponse.body.data.shareToken;

      // Verify the task is shared
      let task = await Task.findById(testTask._id);
      expect(task.isShared).toBe(true);
      expect(task.shareToken).toBeDefined();

      // Disable sharing
      const response = await request(app)
        .delete(`/api/tasks/${testTask._id}/share`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.isShared).toBe(false);
      expect(response.body.data.shareToken).toBeNull();

      // Verify the task is no longer shared in the database
      task = await Task.findById(testTask._id);
      expect(task.isShared).toBe(false);
      expect(task.shareToken).toBeNull();

      // Verify the share link no longer works
      await request(app)
        .get(`/api/tasks/shared/${shareToken}`)
        .expect(404);
    });

    it('should return 404 for non-existent task', async () => {
      const fakeId = new mongoose.Types.ObjectId();
      await request(app)
        .delete(`/api/tasks/${fakeId}/share`)
        .expect(404);
    });
  });
});
