const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const User = require('../models/User');

describe('Email Verification Tests', () => {
  let testUser;
  let verifiedUser;

  beforeAll(async () => {
    // Create a test user with unverified email
    testUser = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      isEmailVerified: false
    });
    await testUser.save();

    // Create a verified user
    verifiedUser = new User({
      email: 'verified@example.com',
      password: 'TestPassword123!',
      firstName: 'Verified',
      lastName: 'User',
      displayName: 'Verified User',
      username: 'verifieduser',
      isEmailVerified: true
    });
    await verifiedUser.save();
  });

  afterAll(async () => {
    await User.deleteMany({ email: { $in: ['test@example.com', 'verified@example.com'] } });
    await mongoose.connection.close();
  });

  describe('Login with unverified email', () => {
    it('should return 403 with email verification required message', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!'
        });

      expect(response.status).toBe(403);
      expect(response.body.error).toBe('Email verification required');
      expect(response.body.requiresEmailVerification).toBe(true);
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBeDefined();
      expect(response.body.refreshToken).toBeDefined();
    });
  });

  describe('Login with verified email', () => {
    it('should allow login for verified users', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'verified@example.com',
          password: 'TestPassword123!'
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Login successful');
      expect(response.body.user).toBeDefined();
      expect(response.body.token).toBeDefined();
      expect(response.body.refreshToken).toBeDefined();
    });
  });

  describe('Protected routes with unverified email', () => {
    let authToken;

    beforeEach(async () => {
      // Get a token for the unverified user (from the login response)
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!'
        });

      authToken = loginResponse.body.token;
    });

    it('should block access to protected routes for unverified users', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error).toBe('Email verification required');
      expect(response.body.requiresEmailVerification).toBe(true);
    });
  });

  describe('Email verification process', () => {
    it('should verify email with valid token', async () => {
      // First, ensure the user has a verification token
      testUser.emailVerificationToken = 'test-token-123';
      testUser.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await testUser.save();

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({
          token: 'test-token-123'
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Email verified successfully');

      // Check that the user is now verified
      const updatedUser = await User.findById(testUser._id);
      expect(updatedUser.isEmailVerified).toBe(true);
      expect(updatedUser.emailVerificationToken).toBeNull();
    });

    it('should allow login after email verification', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'TestPassword123!'
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Login successful');
    });
  });

  describe('Resend verification email', () => {
    it('should resend verification email for unverified user', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({
          email: 'test@example.com'
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Verification email sent successfully');
    });

    it('should not resend verification for already verified user', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({
          email: 'verified@example.com'
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Email already verified');
    });
  });
});
