const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  active: {
    type: Boolean,
    default: true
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
  // Username-based access control (replacing email-based)
  sharedUsernames: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client' }
}, {
  timestamps: true
});

// Index for better query performance
projectSchema.index({ userId: 1 });
projectSchema.index({ 'sharedUsernames': 1 });
projectSchema.index({ shareToken: 1 }, { sparse: true });

// Compound index for project name uniqueness per user
projectSchema.index({ userId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Project', projectSchema);
