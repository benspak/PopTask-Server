const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  color: {
    type: String,
    default: '#3182ce'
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
  }
}, {
  timestamps: true
});

// Index for better query performance
projectSchema.index({ name: 1 });
projectSchema.index({ active: 1 });
projectSchema.index({ shareToken: 1 });

module.exports = mongoose.model('Project', projectSchema);
