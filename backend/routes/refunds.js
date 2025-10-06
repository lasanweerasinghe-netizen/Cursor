const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Refund = require('../models/Refund');
const Concern = require('../models/Concern');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/refunds
// @desc    Create a refund request
// @access  Private (Customer Service Executives)
router.post('/', auth, authorize('customer_service_executive'), [
  body('concernId').isMongoId().withMessage('Valid concern ID is required'),
  body('refundType').isIn(['full', 'partial', 'service_charge_only']).withMessage('Invalid refund type'),
  body('refundAmount').isFloat({ min: 0 }).withMessage('Refund amount must be a positive number'),
  body('refundReason').trim().isLength({ min: 10, max: 500 }).withMessage('Refund reason must be between 10 and 500 characters'),
  body('paymentMethod').isIn(['credit_card', 'debit_card', 'bank_transfer', 'wallet', 'cash']).withMessage('Invalid payment method'),
  body('refundPolicy').optional().isIn(['standard', 'premium', 'flexible']).withMessage('Invalid refund policy')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { 
      concernId, 
      refundType, 
      refundAmount, 
      refundReason, 
      paymentMethod, 
      refundPolicy = 'standard',
      processingFee = 0
    } = req.body;

    // Verify concern exists and is resolved
    const concern = await Concern.findById(concernId)
      .populate('passengerId', 'firstName lastName email');
    
    if (!concern) {
      return res.status(404).json({ message: 'Concern not found' });
    }

    if (concern.status !== 'resolved') {
      return res.status(400).json({ message: 'Concern must be resolved before creating refund' });
    }

    // Get booking details
    const booking = await Booking.findOne({ bookingId: concern.bookingId });
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Validate refund amount
    if (refundAmount > booking.fare.totalFare) {
      return res.status(400).json({ 
        message: 'Refund amount cannot exceed total fare' 
      });
    }

    // Create refund
    const refund = new Refund({
      concernId,
      passengerId: concern.passengerId._id,
      bookingId: concern.bookingId,
      refundType,
      originalAmount: booking.fare.totalFare,
      refundAmount,
      refundReason,
      paymentMethod,
      refundPolicy,
      processingFee,
      processedBy: req.user._id
    });

    await refund.save();

    // Emit real-time notification
    const io = req.app.get('io');
    io.emit('refund_created', {
      refundId: refund._id,
      passengerName: `${concern.passengerId.firstName} ${concern.passengerId.lastName}`,
      refundAmount,
      refundType,
      status: refund.status
    });

    res.status(201).json({
      message: 'Refund request created successfully',
      refund: {
        id: refund._id,
        refundType: refund.refundType,
        refundAmount: refund.refundAmount,
        netRefundAmount: refund.netRefundAmount,
        status: refund.status,
        createdAt: refund.createdAt
      }
    });
  } catch (error) {
    console.error('Create refund error:', error);
    res.status(500).json({ message: 'Server error while creating refund' });
  }
});

// @route   GET /api/refunds
// @desc    Get refunds (filtered by user role)
// @access  Private
router.get('/', auth, [
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'processed', 'failed']).withMessage('Invalid status'),
  query('refundType').optional().isIn(['full', 'partial', 'service_charge_only']).withMessage('Invalid refund type'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, refundType, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    
    // Apply role-based filtering
    if (req.user.role === 'passenger') {
      filter.passengerId = req.user._id;
    }

    // Apply additional filters
    if (status) filter.status = status;
    if (refundType) filter.refundType = refundType;

    const refunds = await Refund.find(filter)
      .populate('passengerId', 'firstName lastName email')
      .populate('processedBy', 'firstName lastName')
      .populate('concernId', 'subject concernType')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Refund.countDocuments(filter);

    res.json({
      refunds,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get refunds error:', error);
    res.status(500).json({ message: 'Server error while fetching refunds' });
  }
});

// @route   GET /api/refunds/:id
// @desc    Get a specific refund
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const refund = await Refund.findById(req.params.id)
      .populate('passengerId', 'firstName lastName email phone')
      .populate('processedBy', 'firstName lastName email')
      .populate('concernId', 'subject concernType description');

    if (!refund) {
      return res.status(404).json({ message: 'Refund not found' });
    }

    // Check access permissions
    if (req.user.role === 'passenger' && refund.passengerId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ refund });
  } catch (error) {
    console.error('Get refund error:', error);
    res.status(500).json({ message: 'Server error while fetching refund' });
  }
});

// @route   PUT /api/refunds/:id/approve
// @desc    Approve a refund request
// @access  Private (Customer Service Executives)
router.put('/:id/approve', auth, authorize('customer_service_executive'), [
  body('paymentDetails.transactionId').optional().trim().notEmpty().withMessage('Transaction ID cannot be empty'),
  body('paymentDetails.bankReference').optional().trim().notEmpty().withMessage('Bank reference cannot be empty'),
  body('paymentDetails.notes').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { paymentDetails } = req.body;
    const refundId = req.params.id;

    const refund = await Refund.findById(refundId);
    if (!refund) {
      return res.status(404).json({ message: 'Refund not found' });
    }

    if (refund.status !== 'pending') {
      return res.status(400).json({ message: 'Refund is not in pending status' });
    }

    // Update refund status
    refund.status = 'approved';
    refund.processedAt = new Date();
    if (paymentDetails) {
      refund.paymentDetails = paymentDetails;
    }

    await refund.save();

    // Emit real-time notification
    const io = req.app.get('io');
    io.emit('refund_approved', {
      refundId: refund._id,
      passengerId: refund.passengerId,
      refundAmount: refund.refundAmount,
      approvedAt: refund.processedAt
    });

    res.json({
      message: 'Refund approved successfully',
      refund: {
        id: refund._id,
        status: refund.status,
        processedAt: refund.processedAt
      }
    });
  } catch (error) {
    console.error('Approve refund error:', error);
    res.status(500).json({ message: 'Server error while approving refund' });
  }
});

// @route   PUT /api/refunds/:id/reject
// @desc    Reject a refund request
// @access  Private (Customer Service Executives)
router.put('/:id/reject', auth, authorize('customer_service_executive'), [
  body('rejectionReason').trim().isLength({ min: 10, max: 500 }).withMessage('Rejection reason must be between 10 and 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { rejectionReason } = req.body;
    const refundId = req.params.id;

    const refund = await Refund.findById(refundId);
    if (!refund) {
      return res.status(404).json({ message: 'Refund not found' });
    }

    if (refund.status !== 'pending') {
      return res.status(400).json({ message: 'Refund is not in pending status' });
    }

    // Update refund status
    refund.status = 'rejected';
    refund.rejectionReason = rejectionReason;
    refund.processedAt = new Date();

    await refund.save();

    // Emit real-time notification
    const io = req.app.get('io');
    io.emit('refund_rejected', {
      refundId: refund._id,
      passengerId: refund.passengerId,
      rejectionReason,
      rejectedAt: refund.processedAt
    });

    res.json({
      message: 'Refund rejected successfully',
      refund: {
        id: refund._id,
        status: refund.status,
        rejectionReason: refund.rejectionReason,
        processedAt: refund.processedAt
      }
    });
  } catch (error) {
    console.error('Reject refund error:', error);
    res.status(500).json({ message: 'Server error while rejecting refund' });
  }
});

// @route   PUT /api/refunds/:id/process
// @desc    Mark refund as processed
// @access  Private (Customer Service Executives)
router.put('/:id/process', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const refundId = req.params.id;

    const refund = await Refund.findById(refundId);
    if (!refund) {
      return res.status(404).json({ message: 'Refund not found' });
    }

    if (refund.status !== 'approved') {
      return res.status(400).json({ message: 'Refund must be approved before processing' });
    }

    // Update refund status
    refund.status = 'processed';
    refund.processedAt = new Date();

    await refund.save();

    // Emit real-time notification
    const io = req.app.get('io');
    io.emit('refund_processed', {
      refundId: refund._id,
      passengerId: refund.passengerId,
      refundAmount: refund.refundAmount,
      processedAt: refund.processedAt
    });

    res.json({
      message: 'Refund processed successfully',
      refund: {
        id: refund._id,
        status: refund.status,
        processedAt: refund.processedAt
      }
    });
  } catch (error) {
    console.error('Process refund error:', error);
    res.status(500).json({ message: 'Server error while processing refund' });
  }
});

// @route   GET /api/refunds/stats/summary
// @desc    Get refund statistics summary
// @access  Private (Customer Service Executives)
router.get('/stats/summary', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const stats = await Refund.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$refundAmount' }
        }
      }
    ]);

    const totalRefunds = await Refund.countDocuments();
    const totalAmount = await Refund.aggregate([
      { $group: { _id: null, total: { $sum: '$refundAmount' } } }
    ]);

    res.json({
      statusBreakdown: stats,
      totalRefunds,
      totalAmount: totalAmount[0]?.total || 0
    });
  } catch (error) {
    console.error('Get refund stats error:', error);
    res.status(500).json({ message: 'Server error while fetching refund statistics' });
  }
});

module.exports = router;