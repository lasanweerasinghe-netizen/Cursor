const mongoose = require('mongoose');

const trainUpdateSchema = new mongoose.Schema({
  trainNumber: {
    type: String,
    required: true,
    trim: true
  },
  trainName: {
    type: String,
    required: true,
    trim: true
  },
  route: {
    from: {
      station: String,
      code: String,
      scheduledTime: Date,
      actualTime: Date,
      platform: String
    },
    to: {
      station: String,
      code: String,
      scheduledTime: Date,
      actualTime: Date,
      platform: String
    }
  },
  status: {
    type: String,
    enum: ['on_time', 'delayed', 'cancelled', 'rescheduled', 'boarding'],
    default: 'on_time'
  },
  delayMinutes: {
    type: Number,
    default: 0,
    min: 0
  },
  currentLocation: {
    station: String,
    code: String,
    platform: String,
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  nextStations: [{
    station: String,
    code: String,
    scheduledTime: Date,
    estimatedTime: Date,
    platform: String,
    status: {
      type: String,
      enum: ['on_time', 'delayed', 'cancelled'],
      default: 'on_time'
    }
  }],
  announcements: [{
    message: String,
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  coachAvailability: {
    ac1: { available: Number, total: Number },
    ac2: { available: Number, total: Number },
    ac3: { available: Number, total: Number },
    sleeper: { available: Number, total: Number },
    general: { available: Number, total: Number }
  },
  weatherConditions: {
    temperature: Number,
    conditions: String,
    visibility: String
  },
  lastUpdated: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for better query performance
trainUpdateSchema.index({ trainNumber: 1, lastUpdated: -1 });
trainUpdateSchema.index({ 'route.from.code': 1, 'route.to.code': 1 });
trainUpdateSchema.index({ status: 1, lastUpdated: -1 });

module.exports = mongoose.model('TrainUpdate', trainUpdateSchema);