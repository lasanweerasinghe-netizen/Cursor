const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Feedback = require('../models/Feedback');
const Concern = require('../models/Concern');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/feedback
// @desc    Submit feedback
// @access  Private
router.post('/', auth, [
  body('feedbackType').isIn(['service_rating', 'concern_resolution', 'general_feedback', 'complaint']).withMessage('Invalid feedback type'),
  body('rating.overall').isInt({ min: 1, max: 5 }).withMessage('Overall rating must be between 1 and 5'),
  body('comments').optional().trim().isLength({ max: 1000 }).withMessage('Comments must not exceed 1000 characters'),
  body('concernId').optional().isMongoId().withMessage('Valid concern ID is required'),
  body('bookingId').optional().trim().notEmpty().withMessage('Booking ID cannot be empty'),
  body('isAnonymous').optional().isBoolean().withMessage('isAnonymous must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      feedbackType,
      rating,
      comments,
      suggestions,
      concernId,
      bookingId,
      isAnonymous = false
    } = req.body;

    // Verify concern exists and belongs to user (if provided)
    if (concernId) {
      const concern = await Concern.findOne({
        _id: concernId,
        passengerId: req.user._id
      });
      if (!concern) {
        return res.status(404).json({ message: 'Concern not found or does not belong to you' });
      }
    }

    const feedback = new Feedback({
      passengerId: req.user._id,
      concernId,
      bookingId,
      feedbackType,
      rating,
      comments,
      suggestions,
      isAnonymous
    });

    await feedback.save();

    res.status(201).json({
      message: 'Feedback submitted successfully',
      feedback: {
        id: feedback._id,
        feedbackType: feedback.feedbackType,
        rating: feedback.rating,
        status: feedback.status,
        createdAt: feedback.createdAt
      }
    });
  } catch (error) {
    console.error('Submit feedback error:', error);
    res.status(500).json({ message: 'Server error while submitting feedback' });
  }
});

// @route   GET /api/feedback
// @desc    Get feedback (filtered by user role)
// @access  Private
router.get('/', auth, [
  query('feedbackType').optional().isIn(['service_rating', 'concern_resolution', 'general_feedback', 'complaint']).withMessage('Invalid feedback type'),
  query('status').optional().isIn(['submitted', 'under_review', 'acknowledged', 'resolved']).withMessage('Invalid status'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { feedbackType, status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    
    // Apply role-based filtering
    if (req.user.role === 'passenger') {
      filter.passengerId = req.user._id;
    }

    // Apply additional filters
    if (feedbackType) filter.feedbackType = feedbackType;
    if (status) filter.status = status;

    const feedback = await Feedback.find(filter)
      .populate('passengerId', 'firstName lastName email')
      .populate('concernId', 'subject concernType')
      .populate('reviewedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Feedback.countDocuments(filter);

    res.json({
      feedback,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get feedback error:', error);
    res.status(500).json({ message: 'Server error while fetching feedback' });
  }
});

// @route   PUT /api/feedback/:id/status
// @desc    Update feedback status (Customer Service Executives)
// @access  Private (Customer Service Executives)
router.put('/:id/status', auth, authorize('customer_service_executive'), [
  body('status').isIn(['submitted', 'under_review', 'acknowledged', 'resolved']).withMessage('Invalid status'),
  body('reviewNotes').optional().trim().isLength({ max: 500 }).withMessage('Review notes must not exceed 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, reviewNotes } = req.body;
    const feedbackId = req.params.id;

    const feedback = await Feedback.findByIdAndUpdate(
      feedbackId,
      {
        status,
        reviewNotes,
        reviewedBy: req.user._id
      },
      { new: true }
    ).populate('passengerId', 'firstName lastName email')
     .populate('reviewedBy', 'firstName lastName');

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    res.json({
      message: 'Feedback status updated successfully',
      feedback
    });
  } catch (error) {
    console.error('Update feedback status error:', error);
    res.status(500).json({ message: 'Server error while updating feedback status' });
  }
});

// @route   POST /api/feedback/:id/response
// @desc    Add response to feedback
// @access  Private (Customer Service Executives)
router.post('/:id/response', auth, authorize('customer_service_executive'), [
  body('message').trim().isLength({ min: 10, max: 1000 }).withMessage('Response message must be between 10 and 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { message } = req.body;
    const feedbackId = req.params.id;

    const feedback = await Feedback.findByIdAndUpdate(
      feedbackId,
      {
        response: {
          message,
          respondedBy: req.user._id,
          respondedAt: new Date()
        }
      },
      { new: true }
    ).populate('passengerId', 'firstName lastName email')
     .populate('response.respondedBy', 'firstName lastName');

    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    res.json({
      message: 'Response added successfully',
      feedback
    });
  } catch (error) {
    console.error('Add feedback response error:', error);
    res.status(500).json({ message: 'Server error while adding response' });
  }
});

// @route   GET /api/feedback/stats/summary
// @desc    Get feedback statistics summary
// @access  Private (Customer Service Executives)
router.get('/stats/summary', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const stats = await Feedback.aggregate([
      {
        $group: {
          _id: '$feedbackType',
          count: { $sum: 1 },
          avgRating: { $avg: '$rating.overall' }
        }
      }
    ]);

    const ratingStats = await Feedback.aggregate([
      {
        $group: {
          _id: '$rating.overall',
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const totalFeedback = await Feedback.countDocuments();
    const avgOverallRating = await Feedback.aggregate([
      { $group: { _id: null, avg: { $avg: '$rating.overall' } } }
    ]);

    res.json({
      feedbackTypeBreakdown: stats,
      ratingDistribution: ratingStats,
      totalFeedback,
      averageRating: avgOverallRating[0]?.avg || 0
    });
  } catch (error) {
    console.error('Get feedback stats error:', error);
    res.status(500).json({ message: 'Server error while fetching feedback statistics' });
  }
});

module.exports = router;