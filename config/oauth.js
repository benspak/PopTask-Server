const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const { generateToken, generateRefreshToken } = require('../middleware/auth');

// Configure Passport
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: `${process.env.BACKEND_URL || 'http://localhost:3001'}/api/auth/google/callback`,
  scope: ['profile', 'email']
}, async (accessToken, refreshToken, profile, done) => {
  try {
    // Extract user information from Google profile
    const googleProfile = {
      id: profile.id,
      email: profile.emails[0].value,
      name: profile.displayName,
      firstName: profile.name.givenName,
      lastName: profile.name.familyName,
      picture: profile.photos[0]?.value
    };

    // Find or create user
    const user = await User.findOrCreateByOAuth('google', googleProfile);

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    done(null, user);
  } catch (error) {
    done(error, null);
  }
}));

// Helper function to generate OAuth response
const generateOAuthResponse = (user) => {
  const token = generateToken(user._id);
  const refreshToken = generateRefreshToken(user._id);

  return {
    success: true,
    message: 'OAuth authentication successful',
    user: user.toPublicJSON(),
    token,
    refreshToken
  };
};

module.exports = {
  passport,
  generateOAuthResponse
};
