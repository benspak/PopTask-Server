const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  dueDate: {
    type: String,
    default: null
  },
  project: {
    type: String,
    default: 'general',
    trim: true
  },
  tags: [{
    type: String,
    trim: true
  }],
  completed: {
    type: Boolean,
    default: false
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  // Sharing fields
  shareToken: {
    type: String,
    unique: true,
    sparse: true
  },
  sharePermission: {
    type: String,
    enum: ['readonly', 'editable'],
    default: 'readonly'
  },
  isShared: {
    type: Boolean,
    default: false
  },
  // View tracking
  shareViewCount: {
    type: Number,
    default: 0
  },
  lastViewedAt: {
    type: Date,
    default: null
  },
  shareCreatedAt: {
    type: Date,
    default: null
  },
  shareExpiresAt: {
    type: Date,
    default: null
  },
  // Email-based access control
  allowedEmails: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  fileAttachments: [{
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    mimetype: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    data: {
      type: Buffer,
      required: true
    },
    hash: {
      type: String,
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  // Time tracking
  timeTracking: {
    isActive: {
      type: Boolean,
      default: false
    },
    totalTime: {
      type: Number, // Total time in seconds
      default: 0
    },
    sessions: [{
      startTime: {
        type: Date,
        required: true
      },
      endTime: {
        type: Date,
        default: null
      },
      duration: {
        type: Number, // Duration in seconds
        default: 0
      },
      notes: {
        type: String,
        default: ''
      }
    }],
    estimatedTime: {
      type: Number, // Estimated time in minutes
      default: null
    }
  }
}, {
  timestamps: true
});

// Index for better query performance
taskSchema.index({ userId: 1 });
taskSchema.index({ title: 1 });
taskSchema.index({ project: 1 });
taskSchema.index({ completed: 1 });
taskSchema.index({ dueDate: 1 });
taskSchema.index({ shareToken: 1 });

module.exports = mongoose.model('Task', taskSchema);
