const mongoose = require('mongoose');

const concernSchema = new mongoose.Schema({
  passengerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  bookingId: {
    type: String,
    required: true
  },
  concernType: {
    type: String,
    enum: ['booking_issue', 'refund_request', 'train_delay', 'cancellation', 'general_inquiry', 'complaint'],
    required: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  subject: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['open', 'in_progress', 'resolved', 'closed'],
    default: 'open'
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolution: {
    type: String,
    trim: true
  },
  resolutionDate: {
    type: Date
  },
  attachments: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  messages: [{
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    isInternal: {
      type: Boolean,
      default: false
    }
  }],
  tags: [String],
  estimatedResolutionTime: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for better query performance
concernSchema.index({ passengerId: 1, status: 1 });
concernSchema.index({ assignedTo: 1, status: 1 });
concernSchema.index({ concernType: 1, priority: 1 });

module.exports = mongoose.model('Concern', concernSchema);