const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  passengerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  concernId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Concern'
  },
  bookingId: {
    type: String
  },
  feedbackType: {
    type: String,
    enum: ['service_rating', 'concern_resolution', 'general_feedback', 'complaint'],
    required: true
  },
  rating: {
    overall: {
      type: Number,
      min: 1,
      max: 5,
      required: true
    },
    responseTime: {
      type: Number,
      min: 1,
      max: 5
    },
    resolutionQuality: {
      type: Number,
      min: 1,
      max: 5
    },
    staffCourtesy: {
      type: Number,
      min: 1,
      max: 5
    },
    communication: {
      type: Number,
      min: 1,
      max: 5
    }
  },
  comments: {
    type: String,
    trim: true
  },
  suggestions: {
    type: String,
    trim: true
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['submitted', 'under_review', 'acknowledged', 'resolved'],
    default: 'submitted'
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewNotes: {
    type: String,
    trim: true
  },
  tags: [String],
  isPublic: {
    type: Boolean,
    default: false
  },
  response: {
    message: String,
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    respondedAt: Date
  }
}, {
  timestamps: true
});

// Index for better query performance
feedbackSchema.index({ passengerId: 1, feedbackType: 1 });
feedbackSchema.index({ concernId: 1 });
feedbackSchema.index({ 'rating.overall': 1 });
feedbackSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Feedback', feedbackSchema);