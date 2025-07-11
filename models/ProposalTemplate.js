const mongoose = require('mongoose');

const proposalTemplateSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: [true, 'Template title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters'],
    default: ''
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: ['web-development', 'mobile-development', 'design', 'consulting', 'marketing', 'maintenance', 'other'],
    default: 'other'
  },
  content: {
    type: String,
    required: [true, 'Template content is required'],
    trim: true
  },
  variables: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    description: {
      type: String,
      trim: true
    },
    defaultValue: {
      type: String,
      trim: true
    },
    required: {
      type: Boolean,
      default: false
    }
  }],
  isPublic: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  usageCount: {
    type: Number,
    default: 0
  },
  lastUsedAt: {
    type: Date,
    default: null
  },
  tags: [{
    type: String,
    trim: true,
    maxlength: [30, 'Tag cannot exceed 30 characters']
  }],
  estimatedValue: {
    type: Number,
    default: 0
  },
  estimatedHours: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Indexes for better query performance
proposalTemplateSchema.index({ userId: 1 });
proposalTemplateSchema.index({ category: 1 });
proposalTemplateSchema.index({ isPublic: 1, isActive: 1 });
proposalTemplateSchema.index({ tags: 1 });

// Compound index for template title uniqueness per user
proposalTemplateSchema.index({ userId: 1, title: 1 }, { unique: true });

// Instance method to increment usage count
proposalTemplateSchema.methods.incrementUsage = function() {
  this.usageCount += 1;
  this.lastUsedAt = new Date();
  return this.save();
};

// Instance method to get public template data
proposalTemplateSchema.methods.toPublicJSON = function() {
  const templateObject = this.toObject();
  delete templateObject.userId;
  return templateObject;
};

// Static method to find public templates
proposalTemplateSchema.statics.findPublic = function() {
  return this.find({ isPublic: true, isActive: true });
};

// Static method to find templates by category
proposalTemplateSchema.statics.findByCategory = function(category) {
  return this.find({ category, isActive: true });
};

// Static method to find templates by tags
proposalTemplateSchema.statics.findByTags = function(tags) {
  return this.find({ tags: { $in: tags }, isActive: true });
};

module.exports = mongoose.model('ProposalTemplate', proposalTemplateSchema);
