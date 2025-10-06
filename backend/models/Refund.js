const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema({
  concernId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Concern',
    required: true
  },
  passengerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  bookingId: {
    type: String,
    required: true
  },
  refundType: {
    type: String,
    enum: ['full', 'partial', 'service_charge_only'],
    required: true
  },
  originalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  refundAmount: {
    type: Number,
    required: true,
    min: 0
  },
  refundReason: {
    type: String,
    required: true,
    trim: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'processed', 'failed'],
    default: 'pending'
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  processedAt: {
    type: Date
  },
  paymentMethod: {
    type: String,
    enum: ['credit_card', 'debit_card', 'bank_transfer', 'wallet', 'cash'],
    required: true
  },
  paymentDetails: {
    transactionId: String,
    bankReference: String,
    notes: String
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  refundPolicy: {
    type: String,
    enum: ['standard', 'premium', 'flexible'],
    default: 'standard'
  },
  processingFee: {
    type: Number,
    default: 0,
    min: 0
  },
  netRefundAmount: {
    type: Number,
    required: true,
    min: 0
  }
}, {
  timestamps: true
});

// Calculate net refund amount before saving
refundSchema.pre('save', function(next) {
  this.netRefundAmount = this.refundAmount - this.processingFee;
  next();
});

// Index for better query performance
refundSchema.index({ passengerId: 1, status: 1 });
refundSchema.index({ concernId: 1 });
refundSchema.index({ processedBy: 1, status: 1 });

module.exports = mongoose.model('Refund', refundSchema);