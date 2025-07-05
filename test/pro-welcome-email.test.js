const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const User = require('../models/User');
const { sendProWelcomeEmail } = require('../services/emailService');

// Mock the email service
jest.mock('../services/emailService', () => ({
  sendProWelcomeEmail: jest.fn()
}));

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  await mongoose.connect(mongoUri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(async () => {
  await User.deleteMany({});
  jest.clearAllMocks();
});

describe('Pro Welcome Email', () => {
  test('should send welcome email when user upgrades to pro', async () => {
    // Create a test user
    const user = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      userType: 'basic',
      isEmailVerified: true
    });
    await user.save();

    // Mock successful email sending
    sendProWelcomeEmail.mockResolvedValue({ id: 'test-email-id' });

    // Upgrade user to pro
    user.userType = 'pro';
    await user.save();

    // Verify email was sent
    expect(sendProWelcomeEmail).toHaveBeenCalledWith(user);
    expect(sendProWelcomeEmail).toHaveBeenCalledTimes(1);
  });

  test('should not send welcome email if user is already pro', async () => {
    // Create a pro user
    const user = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      userType: 'pro',
      isEmailVerified: true
    });
    await user.save();

    // Mock successful email sending
    sendProWelcomeEmail.mockResolvedValue({ id: 'test-email-id' });

    // Try to upgrade again (should not trigger email)
    user.userType = 'pro';
    await user.save();

    // Verify email was not sent
    expect(sendProWelcomeEmail).not.toHaveBeenCalled();
  });

  test('should handle email sending errors gracefully', async () => {
    // Create a test user
    const user = new User({
      email: 'test@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'User',
      displayName: 'Test User',
      username: 'testuser',
      userType: 'basic',
      isEmailVerified: true
    });
    await user.save();

    // Mock email sending failure
    sendProWelcomeEmail.mockRejectedValue(new Error('Email service unavailable'));

    // Upgrade user to pro (should not fail even if email fails)
    user.userType = 'pro';
    await user.save();

    // Verify email was attempted
    expect(sendProWelcomeEmail).toHaveBeenCalledWith(user);
    expect(sendProWelcomeEmail).toHaveBeenCalledTimes(1);
  });
});
