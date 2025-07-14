const mongoose = require('mongoose');

const companySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Company name is required'],
    trim: true,
    maxlength: [100, 'Company name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: ''
  },
  website: {
    type: String,
    trim: true,
    match: [/^https?:\/\/.+/, 'Website must be a valid URL starting with http:// or https://']
  },
  industry: {
    type: String,
    trim: true,
    maxlength: [50, 'Industry cannot exceed 50 characters']
  },
  size: {
    type: String,
    enum: ['1-10', '11-50', '51-200', '201-500', '500+'],
    default: '1-10'
  },
  founded: {
    type: Number,
    min: [1800, 'Founded year must be after 1800'],
    max: [new Date().getFullYear(), 'Founded year cannot be in the future']
  },
  location: {
    city: {
      type: String,
      trim: true,
      maxlength: [50, 'City cannot exceed 50 characters']
    },
    state: {
      type: String,
      trim: true,
      maxlength: [50, 'State cannot exceed 50 characters']
    },
    country: {
      type: String,
      trim: true,
      maxlength: [50, 'Country cannot exceed 50 characters']
    }
  },
  contact: {
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email address']
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters']
    }
  },
  social: {
    linkedin: {
      type: String,
      trim: true
    },
    twitter: {
      type: String,
      trim: true
    },
    facebook: {
      type: String,
      trim: true
    },
    github: {
      type: String,
      trim: true
    },
    x: {
      type: String,
      trim: true
    },
    instagram: {
      type: String,
      trim: true
    }
  },
  logo: {
    dataUrl: {
      type: String,
      trim: true
    },
    filename: {
      type: String,
      trim: true
    },
    originalName: {
      type: String,
      trim: true
    },
    mimetype: {
      type: String,
      trim: true
    },
    size: {
      type: Number
    }
  },
  // Verification fields
  isVerified: {
    type: Boolean,
    default: false
  },
  verificationToken: {
    type: String,
    default: null
  },
  verificationExpires: {
    type: Date,
    default: null
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  verifiedAt: {
    type: Date,
    default: null
  },
  // Public access token
  publicToken: {
    type: String,
    default: null,
    unique: true,
    sparse: true
  },
  // Creator and ownership
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Company status
  isActive: {
    type: Boolean,
    default: true
  },
  // View tracking
  viewCount: {
    type: Number,
    default: 0
  },
  lastViewedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Indexes for better query performance
companySchema.index({ createdBy: 1 });
companySchema.index({ isVerified: 1 });
companySchema.index({ isActive: 1 });
companySchema.index({ name: 1 });
companySchema.index({ 'location.country': 1 });
companySchema.index({ industry: 1 });

// Compound index for company name uniqueness per creator
companySchema.index({ createdBy: 1, name: 1 }, { unique: true });

// Instance method to generate verification token
companySchema.methods.generateVerificationToken = function() {
  const crypto = require('crypto');
  this.verificationToken = crypto.randomBytes(32).toString('hex');
  this.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  return this.verificationToken;
};

// Instance method to generate public token
companySchema.methods.generatePublicToken = function() {
  const crypto = require('crypto');
  this.publicToken = crypto.randomBytes(32).toString('hex');
  return this.publicToken;
};

// Instance method to verify company
companySchema.methods.verify = function(verifiedBy) {
  this.isVerified = true;
  this.verifiedBy = verifiedBy;
  this.verifiedAt = new Date();
  this.verificationToken = null;
  this.verificationExpires = null;
  // Generate public token when company is verified
  if (!this.publicToken) {
    this.generatePublicToken();
  }
  return this;
};

// Instance method to get public profile (without sensitive data)
companySchema.methods.toPublicJSON = function() {
  const companyObject = this.toObject();
  delete companyObject.verificationToken;
  delete companyObject.verificationExpires;
  return companyObject;
};

// Static method to find verified companies
companySchema.statics.findVerified = function() {
  return this.find({ isVerified: true, isActive: true });
};

// Static method to find by verification token
companySchema.statics.findByVerificationToken = function(token) {
  return this.findOne({
    verificationToken: token,
    verificationExpires: { $gt: new Date() }
  });
};

// Static method to find by public token
companySchema.statics.findByPublicToken = function(token) {
  return this.findOne({
    publicToken: token,
    isVerified: true,
    isActive: true
  });
};

module.exports = mongoose.model('Company', companySchema);
