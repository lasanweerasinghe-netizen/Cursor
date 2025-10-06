const express = require('express');
const Concern = require('../models/Concern');
const Refund = require('../models/Refund');
const Feedback = require('../models/Feedback');
const TrainUpdate = require('../models/TrainUpdate');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/dashboard/stats
// @desc    Get dashboard statistics
// @access  Private
router.get('/stats', auth, async (req, res) => {
  try {
    let filter = {};
    
    // Apply role-based filtering
    if (req.user.role === 'passenger') {
      filter.passengerId = req.user._id;
    } else if (req.user.role === 'customer_service_executive') {
      filter.$or = [
        { assignedTo: req.user._id },
        { assignedTo: { $exists: false } },
        { assignedTo: null }
      ];
    }

    // Get concern statistics
    const concernStats = await Concern.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get refund statistics (only for executives and admins)
    let refundStats = [];
    if (req.user.role !== 'passenger') {
      refundStats = await Refund.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalAmount: { $sum: '$refundAmount' }
          }
        }
      ]);
    }

    // Get feedback statistics
    const feedbackFilter = req.user.role === 'passenger' ? { passengerId: req.user._id } : {};
    const feedbackStats = await Feedback.aggregate([
      { $match: feedbackFilter },
      {
        $group: {
          _id: '$feedbackType',
          count: { $sum: 1 },
          avgRating: { $avg: '$rating.overall' }
        }
      }
    ]);

    // Get train delay statistics (only for executives and admins)
    let trainStats = [];
    if (req.user.role !== 'passenger') {
      trainStats = await TrainUpdate.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            avgDelay: { $avg: '$delayMinutes' }
          }
        }
      ]);
    }

    // Get recent concerns
    const recentConcerns = await Concern.find(filter)
      .populate('passengerId', 'firstName lastName email')
      .populate('assignedTo', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get recent feedback
    const recentFeedback = await Feedback.find(feedbackFilter)
      .populate('passengerId', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      concernStats,
      refundStats,
      feedbackStats,
      trainStats,
      recentConcerns,
      recentFeedback
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ message: 'Server error while fetching dashboard statistics' });
  }
});

// @route   GET /api/dashboard/concerns/priority
// @desc    Get concerns by priority
// @access  Private (Customer Service Executives)
router.get('/concerns/priority', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const priorityConcerns = await Concern.aggregate([
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 },
          concerns: {
            $push: {
              id: '$_id',
              subject: '$subject',
              concernType: '$concernType',
              status: '$status',
              createdAt: '$createdAt'
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({ priorityConcerns });
  } catch (error) {
    console.error('Get priority concerns error:', error);
    res.status(500).json({ message: 'Server error while fetching priority concerns' });
  }
});

// @route   GET /api/dashboard/performance
// @desc    Get performance metrics
// @access  Private (Customer Service Executives)
router.get('/performance', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const userId = req.user._id;
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get concerns handled by this executive
    const concernsHandled = await Concern.countDocuments({
      assignedTo: userId,
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Get resolved concerns
    const concernsResolved = await Concern.countDocuments({
      assignedTo: userId,
      status: 'resolved',
      updatedAt: { $gte: thirtyDaysAgo }
    });

    // Get average resolution time
    const resolutionTimes = await Concern.aggregate([
      {
        $match: {
          assignedTo: userId,
          status: 'resolved',
          resolutionDate: { $exists: true },
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $project: {
          resolutionTime: {
            $divide: [
              { $subtract: ['$resolutionDate', '$createdAt'] },
              1000 * 60 * 60 // Convert to hours
            ]
          }
        }
      },
      {
        $group: {
          _id: null,
          avgResolutionTime: { $avg: '$resolutionTime' }
        }
      }
    ]);

    // Get refunds processed
    const refundsProcessed = await Refund.countDocuments({
      processedBy: userId,
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Get feedback ratings for this executive
    const feedbackRatings = await Feedback.aggregate([
      {
        $lookup: {
          from: 'concerns',
          localField: 'concernId',
          foreignField: '_id',
          as: 'concern'
        }
      },
      {
        $match: {
          'concern.assignedTo': userId,
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating.overall' },
          totalFeedback: { $sum: 1 }
        }
      }
    ]);

    res.json({
      concernsHandled,
      concernsResolved,
      resolutionRate: concernsHandled > 0 ? (concernsResolved / concernsHandled * 100).toFixed(2) : 0,
      avgResolutionTime: resolutionTimes[0]?.avgResolutionTime || 0,
      refundsProcessed,
      avgFeedbackRating: feedbackRatings[0]?.avgRating || 0,
      totalFeedback: feedbackRatings[0]?.totalFeedback || 0
    });
  } catch (error) {
    console.error('Get performance metrics error:', error);
    res.status(500).json({ message: 'Server error while fetching performance metrics' });
  }
});

// @route   GET /api/dashboard/trends
// @desc    Get trends data
// @access  Private (Customer Service Executives)
router.get('/trends', auth, authorize('customer_service_executive'), async (req, res) => {
  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get daily concern trends
    const concernTrends = await Concern.aggregate([
      {
        $match: {
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    // Get daily refund trends
    const refundTrends = await Refund.aggregate([
      {
        $match: {
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            status: '$status'
          },
          count: { $sum: 1 },
          totalAmount: { $sum: '$refundAmount' }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    // Get concern type distribution
    const concernTypeDistribution = await Concern.aggregate([
      {
        $match: {
          createdAt: { $gte: thirtyDaysAgo }
        }
      },
      {
        $group: {
          _id: '$concernType',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    res.json({
      concernTrends,
      refundTrends,
      concernTypeDistribution
    });
  } catch (error) {
    console.error('Get trends data error:', error);
    res.status(500).json({ message: 'Server error while fetching trends data' });
  }
});

module.exports = router;