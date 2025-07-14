const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  // Basic job information
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true,
    maxlength: [100, 'Job title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Job description is required'],
    trim: true,
    maxlength: [5000, 'Job description cannot exceed 5000 characters']
  },
  requirements: {
    type: String,
    trim: true,
    maxlength: [2000, 'Requirements cannot exceed 2000 characters'],
    default: ''
  },
  responsibilities: {
    type: String,
    trim: true,
    maxlength: [2000, 'Responsibilities cannot exceed 2000 characters'],
    default: ''
  },

  // Company and creator information
  companyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Company is required']
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Creator is required']
  },

  // Job details
  location: {
    type: {
      type: String,
      enum: ['remote', 'onsite', 'hybrid'],
      default: 'onsite'
    },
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

  // Compensation and benefits
  salary: {
    min: {
      type: Number,
      min: [0, 'Minimum salary cannot be negative']
    },
    max: {
      type: Number,
      min: [0, 'Maximum salary cannot be negative']
    },
    currency: {
      type: String,
      default: 'USD',
      enum: ['USD', 'EUR', 'GBP', 'CAD', 'AUD']
    },
    period: {
      type: String,
      enum: ['hourly', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'yearly'
    },
    isNegotiable: {
      type: Boolean,
      default: false
    }
  },

  // Job type and level
  type: {
    type: String,
    enum: ['full-time', 'part-time', 'contract', 'internship', 'freelance'],
    default: 'full-time'
  },
  level: {
    type: String,
    enum: ['entry', 'junior', 'mid', 'senior', 'lead', 'executive'],
    default: 'mid'
  },

  // Skills and categories
  skills: [{
    type: String,
    trim: true,
    maxlength: [50, 'Skill name cannot exceed 50 characters']
  }],
  category: {
    type: String,
    enum: [
      'engineering', 'design', 'marketing', 'sales', 'product',
      'operations', 'finance', 'hr', 'legal', 'customer-support',
      'data-science', 'devops', 'qa', 'content', 'other'
    ],
    default: 'other'
  },

  // Application settings
  applicationSettings: {
    allowEmailApplications: {
      type: Boolean,
      default: true
    },
    applicationEmail: {
      type: String,
      trim: true,
      lowercase: true
    },
    requireCoverLetter: {
      type: Boolean,
      default: false
    },
    requirePortfolio: {
      type: Boolean,
      default: false
    },
    maxApplications: {
      type: Number,
      default: 100,
      min: [1, 'Maximum applications must be at least 1']
    }
  },

  // Status and visibility
  status: {
    type: String,
    enum: ['draft', 'published', 'paused', 'closed', 'archived'],
    default: 'draft'
  },
  isActive: {
    type: Boolean,
    default: true
  },

  // Publishing and expiration
  publishedAt: {
    type: Date,
    default: null
  },
  expiresAt: {
    type: Date,
    default: null
  },

  // Analytics and tracking
  viewCount: {
    type: Number,
    default: 0
  },
  applicationCount: {
    type: Number,
    default: 0
  },
  lastViewedAt: {
    type: Date,
    default: null
  },

  // SEO and sharing
  slug: {
    type: String,
    unique: true,
    sparse: true
  },
  shareToken: {
    type: String,
    unique: true,
    sparse: true
  },

  // Benefits and perks
  benefits: [{
    type: String,
    trim: true,
    maxlength: [100, 'Benefit cannot exceed 100 characters']
  }],

  // Application tracking
  applications: [{
    applicant: {
      name: {
        type: String,
        required: true,
        trim: true
      },
      email: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
      },
      phone: {
        type: String,
        trim: true
      },
      resume: {
        filename: String,
        originalName: String,
        mimetype: String,
        size: Number,
        data: Buffer
      },
      coverLetter: {
        type: String,
        trim: true
      },
      portfolio: {
        type: String,
        trim: true
      },
      status: {
        type: String,
        enum: ['new', 'reviewed', 'shortlisted', 'interviewed', 'hired', 'rejected'],
        default: 'new'
      },
      notes: {
        type: String,
        trim: true
      },
      appliedAt: {
        type: Date,
        default: Date.now
      }
    }
  }],

  // Tags for search and filtering
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }]
}, {
  timestamps: true
});

// Indexes for better query performance
jobSchema.index({ companyId: 1 });
jobSchema.index({ createdBy: 1 });
jobSchema.index({ status: 1 });
jobSchema.index({ isActive: 1 });
jobSchema.index({ category: 1 });
jobSchema.index({ 'location.type': 1 });
jobSchema.index({ type: 1 });
jobSchema.index({ level: 1 });
jobSchema.index({ publishedAt: 1 });
jobSchema.index({ expiresAt: 1 });
jobSchema.index({ slug: 1 });
jobSchema.index({ shareToken: 1 });

// Compound indexes for common queries
jobSchema.index({ companyId: 1, status: 1 });
jobSchema.index({ createdBy: 1, status: 1 });
jobSchema.index({ isActive: 1, status: 1 });

// Text index for search
jobSchema.index({
  title: 'text',
  description: 'text',
  requirements: 'text',
  responsibilities: 'text',
  skills: 'text',
  tags: 'text'
});

// Instance method to generate slug
jobSchema.methods.generateSlug = function() {
  const slug = this.title
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim('-');

  this.slug = `${slug}-${Date.now()}`;
  return this.slug;
};

// Instance method to generate share token
jobSchema.methods.generateShareToken = function() {
  const crypto = require('crypto');
  this.shareToken = crypto.randomBytes(32).toString('hex');
  return this.shareToken;
};

// Instance method to publish job
jobSchema.methods.publish = function() {
  this.status = 'published';
  this.publishedAt = new Date();
  if (!this.slug) {
    this.generateSlug();
  }
  if (!this.shareToken) {
    this.generateShareToken();
  }
  return this;
};

// Instance method to get public profile (without sensitive data)
jobSchema.methods.toPublicJSON = function() {
  const jobObject = this.toObject();
  delete jobObject.applications;
  delete jobObject.viewCount;
  delete jobObject.applicationCount;
  delete jobObject.lastViewedAt;
  return jobObject;
};

// Static method to find active jobs
jobSchema.statics.findActive = function() {
  return this.find({
    isActive: true,
    status: 'published',
    $or: [
      { expiresAt: null },
      { expiresAt: { $gt: new Date() } }
    ]
  });
};

// Static method to find by slug
jobSchema.statics.findBySlug = function(slug) {
  return this.findOne({ slug, isActive: true });
};

// Static method to find by share token
jobSchema.statics.findByShareToken = function(token) {
  return this.findOne({
    shareToken: token,
    isActive: true,
    status: 'published'
  });
};

// Pre-save middleware to generate slug if not provided
jobSchema.pre('save', function(next) {
  if (this.isModified('title') && !this.slug) {
    this.generateSlug();
  }
  next();
});

module.exports = mongoose.model('Job', jobSchema);
