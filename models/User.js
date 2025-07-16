const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email address']
  },
  password: {
    type: String,
    required: function() {
      // Password is only required if no OAuth provider is set
      return !this.oauthProviders || Object.keys(this.oauthProviders).length === 0;
    },
    minlength: [12, 'Password must be at least 12 characters long'],
    validate: {
      validator: function(password) {
        // Password must contain uppercase, lowercase, and special character
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
        return hasUpperCase && hasLowerCase && hasSpecialChar;
      },
      message: 'Password must contain at least one uppercase letter, one lowercase letter, and one special character'
    }
  },
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  displayName: {
    type: String,
    required: [true, 'Display name is required'],
    trim: true,
    maxlength: [100, 'Display name cannot exceed 100 characters']
  },
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    minlength: [3, 'Username must be at least 3 characters long'],
    maxlength: [30, 'Username cannot exceed 30 characters'],
    match: [/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens']
  },
  profilePicture: {
    type: String,
    default: null,
    trim: true
  },
  biography: {
    type: String,
    maxlength: [500, 'Biography cannot exceed 500 characters'],
    trim: true,
    default: ''
  },
  userType: {
    type: String,
    enum: ['basic', 'pro', 'admin'],
    default: 'basic'
  },
  // OAuth provider information
  oauthProviders: {
    google: {
      id: String,
      email: String,
      name: String,
      picture: String
    }
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: {
    type: String,
    default: null
  },
  emailVerificationExpires: {
    type: Date,
    default: null
  },
  passwordResetToken: {
    type: String,
    default: null
  },
  passwordResetExpires: {
    type: Date,
    default: null
  },
  lastLogin: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: {
    type: Date,
    default: null
  },
  timezone: {
    type: String,
    default: 'UTC',
    trim: true
  }
}, {
  timestamps: true
});

// Indexes for better query performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ userType: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ emailVerificationToken: 1 });
userSchema.index({ passwordResetToken: 1 });
userSchema.index({ 'oauthProviders.google.id': 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for account lock status
userSchema.virtual('isLocked').get(function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
});

// Virtual to check if user has OAuth providers
userSchema.virtual('hasOAuthProviders').get(function() {
  return this.oauthProviders && this.oauthProviders.google?.id;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new) and exists
  if (!this.isModified('password') || !this.password) return next();

  try {
    // Hash password with salt rounds of 12
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Pre-save middleware to generate email verification token
userSchema.pre('save', function(next) {
  if (this.isNew && !this.emailVerificationToken) {
    this.emailVerificationToken = this.generateToken();
    this.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  }
  next();
});

// Instance method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

// Instance method to generate random token
userSchema.methods.generateToken = function() {
  return require('crypto').randomBytes(32).toString('hex');
};

// Instance method to generate password reset token
userSchema.methods.generatePasswordResetToken = function() {
  this.passwordResetToken = this.generateToken();
  this.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  return this.passwordResetToken;
};

// Instance method to increment login attempts
userSchema.methods.incLoginAttempts = function() {
  // If we have a previous lock that has expired, restart at 1
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: { lockUntil: 1 },
      $set: { loginAttempts: 1 }
    });
  }

  const updates = { $inc: { loginAttempts: 1 } };

  // Lock account after 5 failed attempts for 2 hours
  if (this.loginAttempts + 1 >= 5 && !this.isLocked) {
    updates.$set = { lockUntil: Date.now() + 2 * 60 * 60 * 1000 };
  }

  return this.updateOne(updates);
};

// Instance method to reset login attempts
userSchema.methods.resetLoginAttempts = function() {
  return this.updateOne({
    $unset: { loginAttempts: 1, lockUntil: 1 },
    $set: { lastLogin: new Date() }
  });
};

// Instance method to check if user can authenticate
userSchema.methods.canAuthenticate = function() {
  return this.isActive && !this.isLocked;
};

// Method to get public profile (without sensitive data)
userSchema.methods.toPublicJSON = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.emailVerificationToken;
  delete userObject.emailVerificationExpires;
  delete userObject.passwordResetToken;
  delete userObject.passwordResetExpires;
  delete userObject.loginAttempts;
  delete userObject.lockUntil;
  return userObject;
};

// Static method to find by email
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase() });
};

// Static method to find by username
userSchema.statics.findByUsername = function(username) {
  return this.findOne({ username: username.toLowerCase() });
};

// Static method to find by OAuth provider ID
userSchema.statics.findByOAuthProvider = function(provider, providerId) {
  return this.findOne({ [`oauthProviders.${provider}.id`]: providerId });
};

// Static method to find or create user by OAuth
userSchema.statics.findOrCreateByOAuth = async function(provider, profile) {
  let user = await this.findByOAuthProvider(provider, profile.id);

  if (!user) {
    // Check if user exists by email
    user = await this.findByEmail(profile.email);

    if (user) {
      // Link existing account to OAuth provider
      user.oauthProviders = user.oauthProviders || {};
      user.oauthProviders[provider] = {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        picture: profile.picture
      };
      user.isEmailVerified = true; // OAuth users are considered verified
      await user.save();
    } else {
      // Create new user
      const username = await this.generateUniqueUsername(profile.username || profile.name);
      user = new this({
        email: profile.email,
        firstName: profile.firstName || profile.name.split(' ')[0] || '',
        lastName: profile.lastName || profile.name.split(' ').slice(1).join(' ') || '',
        displayName: profile.name,
        username,
        profilePicture: profile.picture,
        oauthProviders: {
          [provider]: {
            id: profile.id,
            email: profile.email,
            name: profile.name,
            picture: profile.picture
          }
        },
        isEmailVerified: true // OAuth users are considered verified
      });
      await user.save();
    }
  }

  return user;
};

// Static method to generate unique username
userSchema.statics.generateUniqueUsername = async function(baseUsername) {
  if (!baseUsername) {
    baseUsername = 'user';
  }

  // Clean username (only alphanumeric, underscores, hyphens)
  let cleanUsername = baseUsername.toLowerCase().replace(/[^a-z0-9_-]/g, '');

  // Ensure it starts with a letter
  if (!/^[a-z]/.test(cleanUsername)) {
    cleanUsername = 'user' + cleanUsername;
  }

  // Ensure minimum length
  if (cleanUsername.length < 3) {
    cleanUsername = cleanUsername + '123';
  }

  // Truncate if too long
  if (cleanUsername.length > 30) {
    cleanUsername = cleanUsername.substring(0, 30);
  }

  let username = cleanUsername;
  let counter = 1;

  // Keep trying until we find a unique username
  while (await this.findByUsername(username)) {
    username = `${cleanUsername}${counter}`;
    counter++;

    // Prevent infinite loop
    if (counter > 100) {
      username = `user${Date.now()}`;
      break;
    }
  }

  return username;
};

module.exports = mongoose.model('User', userSchema);
