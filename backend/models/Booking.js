const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  bookingId: {
    type: String,
    required: true,
    unique: true
  },
  passengerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  trainNumber: {
    type: String,
    required: true
  },
  trainName: {
    type: String,
    required: true
  },
  journeyDate: {
    type: Date,
    required: true
  },
  from: {
    station: String,
    code: String,
    scheduledTime: Date
  },
  to: {
    station: String,
    code: String,
    scheduledTime: Date
  },
  passengers: [{
    name: String,
    age: Number,
    gender: {
      type: String,
      enum: ['male', 'female', 'other']
    },
    seatNumber: String,
    coach: String,
    berth: String,
    passengerType: {
      type: String,
      enum: ['adult', 'child', 'senior', 'student'],
      default: 'adult'
    }
  }],
  fare: {
    baseFare: Number,
    taxes: Number,
    totalFare: Number,
    currency: {
      type: String,
      default: 'INR'
    }
  },
  payment: {
    method: {
      type: String,
      enum: ['credit_card', 'debit_card', 'net_banking', 'upi', 'wallet'],
      required: true
    },
    transactionId: String,
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed', 'refunded'],
      default: 'pending'
    },
    paidAt: Date
  },
  status: {
    type: String,
    enum: ['confirmed', 'cancelled', 'partially_cancelled', 'refunded'],
    default: 'confirmed'
  },
  cancellationPolicy: {
    canCancel: Boolean,
    cancellationDeadline: Date,
    refundPercentage: Number
  },
  pnr: {
    type: String,
    required: true,
    unique: true
  },
  bookingClass: {
    type: String,
    enum: ['AC1', 'AC2', 'AC3', 'Sleeper', 'General'],
    required: true
  },
  bookingSource: {
    type: String,
    enum: ['website', 'mobile_app', 'counter', 'agent'],
    default: 'website'
  },
  specialRequests: [String],
  lastModified: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for better query performance
bookingSchema.index({ passengerId: 1, status: 1 });
bookingSchema.index({ bookingId: 1 });
bookingSchema.index({ pnr: 1 });
bookingSchema.index({ trainNumber: 1, journeyDate: 1 });

module.exports = mongoose.model('Booking', bookingSchema);