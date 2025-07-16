const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../server');
const User = require('../models/User');

let mongoServer;

beforeAll(async () => {
  // Start in-memory MongoDB server
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();

  // Connect to in-memory database
  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
});

afterAll(async () => {
  // Clean up
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  // Clear database before each test
  await User.deleteMany({});
});

describe('OAuth Configuration', () => {
  test('should have OAuth routes configured', async () => {
    // Test Google OAuth route
    const googleResponse = await request(app)
      .get('/api/auth/google')
      .expect(302); // Should redirect to Google OAuth

    expect(googleResponse.headers.location).toContain('accounts.google.com');
  });

  test('should handle OAuth token exchange', async () => {
    const mockGoogleProfile = {
      id: '123456789',
      email: 'test@example.com',
      name: 'Test User',
      firstName: 'Test',
      lastName: 'User',
      picture: 'https://example.com/avatar.jpg'
    };

    // Mock the Google OAuth verification
    const mockGoogleResponse = {
      id: mockGoogleProfile.id,
      email: mockGoogleProfile.email,
      name: mockGoogleProfile.name,
      given_name: mockGoogleProfile.firstName,
      family_name: mockGoogleProfile.lastName,
      picture: mockGoogleProfile.picture
    };

    // Mock fetch for Google API
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockGoogleResponse),
      })
    );

    const response = await request(app)
      .post('/api/auth/oauth/token')
      .send({
        provider: 'google',
        accessToken: 'mock_access_token'
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe(mockGoogleProfile.email);
    expect(response.body.user.oauthProviders.google.id).toBe(mockGoogleProfile.id);
    expect(response.body.token).toBeDefined();
    expect(response.body.refreshToken).toBeDefined();
  });

  test('should handle invalid OAuth token', async () => {
    // Mock failed Google API response
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: false,
        status: 401,
      })
    );

    const response = await request(app)
      .post('/api/auth/oauth/token')
      .send({
        provider: 'google',
        accessToken: 'invalid_token'
      })
      .expect(401);

    expect(response.body.error).toBe('Invalid OAuth token');
  });

  test('should handle unsupported provider', async () => {
    const response = await request(app)
      .post('/api/auth/oauth/token')
      .send({
        provider: 'facebook',
        accessToken: 'mock_token'
      })
      .expect(400);

    expect(response.body.error).toBe('Unsupported provider');
  });

  test('should link OAuth to existing email account', async () => {
    // Create existing user
    const existingUser = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Existing',
      lastName: 'User',
      displayName: 'Existing User',
      username: 'existinguser',
      isEmailVerified: true
    });
    await existingUser.save();

    const mockGoogleProfile = {
      id: '123456789',
      email: 'test@example.com',
      name: 'Test User',
      firstName: 'Test',
      lastName: 'User',
      picture: 'https://example.com/avatar.jpg'
    };

    // Mock Google API response
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({
          id: mockGoogleProfile.id,
          email: mockGoogleProfile.email,
          name: mockGoogleProfile.name,
          given_name: mockGoogleProfile.firstName,
          family_name: mockGoogleProfile.lastName,
          picture: mockGoogleProfile.picture
        }),
      })
    );

    const response = await request(app)
      .post('/api/auth/oauth/token')
      .send({
        provider: 'google',
        accessToken: 'mock_access_token'
      })
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe('test@example.com');
    expect(response.body.user.oauthProviders.google.id).toBe('123456789');

    // Verify the user was linked
    const updatedUser = await User.findById(response.body.user.id);
    expect(updatedUser.oauthProviders.google.id).toBe('123456789');
  });
});

describe('User Model OAuth Methods', () => {
  test('should find user by OAuth provider', async () => {
    const user = new User({
      email: 'test@example.com',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      oauthProviders: {
        google: {
          id: '123456789',
          email: 'test@example.com',
          name: 'Test User',
          picture: 'https://example.com/avatar.jpg'
        }
      },
      isEmailVerified: true
    });
    await user.save();

    const foundUser = await User.findByOAuthProvider('google', '123456789');
    expect(foundUser).toBeDefined();
    expect(foundUser.email).toBe('test@example.com');
  });

  test('should generate unique username', async () => {
    const username1 = await User.generateUniqueUsername('testuser');
    const username2 = await User.generateUniqueUsername('testuser');

    expect(username1).toBe('testuser');
    expect(username2).toBe('testuser1');
  });

  test('should create user with OAuth provider', async () => {
    const profile = {
      id: '123456789',
      email: 'newuser@example.com',
      name: 'New User',
      firstName: 'New',
      lastName: 'User',
      picture: 'https://example.com/avatar.jpg'
    };

    const user = await User.findOrCreateByOAuth('google', profile);

    expect(user.email).toBe('newuser@example.com');
    expect(user.oauthProviders.google.id).toBe('123456789');
    expect(user.isEmailVerified).toBe(true);
  });
});
