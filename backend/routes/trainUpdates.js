const express = require('express');
const { body, validationResult, query } = require('express-validator');
const TrainUpdate = require('../models/TrainUpdate');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/train-updates
// @desc    Get train updates with optional filtering
// @access  Private
router.get('/', auth, [
  query('trainNumber').optional().trim().notEmpty().withMessage('Train number cannot be empty'),
  query('from').optional().trim().notEmpty().withMessage('From station code cannot be empty'),
  query('to').optional().trim().notEmpty().withMessage('To station code cannot be empty'),
  query('status').optional().isIn(['on_time', 'delayed', 'cancelled', 'rescheduled', 'boarding']).withMessage('Invalid status'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { trainNumber, from, to, status, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    let filter = {};
    
    // Apply filters
    if (trainNumber) filter.trainNumber = trainNumber;
    if (status) filter.status = status;
    if (from) filter['route.from.code'] = from;
    if (to) filter['route.to.code'] = to;

    const trainUpdates = await TrainUpdate.find(filter)
      .sort({ lastUpdated: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await TrainUpdate.countDocuments(filter);

    res.json({
      trainUpdates,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get train updates error:', error);
    res.status(500).json({ message: 'Server error while fetching train updates' });
  }
});

// @route   GET /api/train-updates/:trainNumber
// @desc    Get specific train update
// @access  Private
router.get('/:trainNumber', auth, async (req, res) => {
  try {
    const trainUpdate = await TrainUpdate.findOne({ 
      trainNumber: req.params.trainNumber 
    }).sort({ lastUpdated: -1 });

    if (!trainUpdate) {
      return res.status(404).json({ message: 'Train update not found' });
    }

    res.json({ trainUpdate });
  } catch (error) {
    console.error('Get train update error:', error);
    res.status(500).json({ message: 'Server error while fetching train update' });
  }
});

// @route   POST /api/train-updates
// @desc    Create or update train information
// @access  Private (Admin/Customer Service Executives)
router.post('/', auth, [
  body('trainNumber').trim().notEmpty().withMessage('Train number is required'),
  body('trainName').trim().notEmpty().withMessage('Train name is required'),
  body('route.from.station').trim().notEmpty().withMessage('From station is required'),
  body('route.from.code').trim().notEmpty().withMessage('From station code is required'),
  body('route.to.station').trim().notEmpty().withMessage('To station is required'),
  body('route.to.code').trim().notEmpty().withMessage('To station code is required'),
  body('status').isIn(['on_time', 'delayed', 'cancelled', 'rescheduled', 'boarding']).withMessage('Invalid status'),
  body('delayMinutes').optional().isInt({ min: 0 }).withMessage('Delay minutes must be a non-negative integer')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      trainNumber,
      trainName,
      route,
      status,
      delayMinutes = 0,
      currentLocation,
      nextStations = [],
      announcements = [],
      coachAvailability,
      weatherConditions
    } = req.body;

    // Check if train update already exists
    let trainUpdate = await TrainUpdate.findOne({ trainNumber });

    if (trainUpdate) {
      // Update existing train update
      Object.assign(trainUpdate, {
        trainName,
        route,
        status,
        delayMinutes,
        currentLocation,
        nextStations,
        announcements,
        coachAvailability,
        weatherConditions,
        lastUpdated: new Date()
      });
    } else {
      // Create new train update
      trainUpdate = new TrainUpdate({
        trainNumber,
        trainName,
        route,
        status,
        delayMinutes,
        currentLocation,
        nextStations,
        announcements,
        coachAvailability,
        weatherConditions
      });
    }

    await trainUpdate.save();

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('train_update', {
      trainNumber,
      trainName,
      status,
      delayMinutes,
      lastUpdated: trainUpdate.lastUpdated
    });

    res.status(201).json({
      message: 'Train update saved successfully',
      trainUpdate
    });
  } catch (error) {
    console.error('Create/update train update error:', error);
    res.status(500).json({ message: 'Server error while saving train update' });
  }
});

// @route   PUT /api/train-updates/:trainNumber/status
// @desc    Update train status
// @access  Private (Admin/Customer Service Executives)
router.put('/:trainNumber/status', auth, [
  body('status').isIn(['on_time', 'delayed', 'cancelled', 'rescheduled', 'boarding']).withMessage('Invalid status'),
  body('delayMinutes').optional().isInt({ min: 0 }).withMessage('Delay minutes must be a non-negative integer'),
  body('currentLocation.station').optional().trim().notEmpty().withMessage('Current location station cannot be empty'),
  body('currentLocation.code').optional().trim().notEmpty().withMessage('Current location code cannot be empty')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, delayMinutes = 0, currentLocation } = req.body;
    const trainNumber = req.params.trainNumber;

    const trainUpdate = await TrainUpdate.findOne({ trainNumber });
    if (!trainUpdate) {
      return res.status(404).json({ message: 'Train update not found' });
    }

    // Update status and related fields
    trainUpdate.status = status;
    trainUpdate.delayMinutes = delayMinutes;
    if (currentLocation) {
      trainUpdate.currentLocation = {
        ...trainUpdate.currentLocation,
        ...currentLocation,
        lastUpdated: new Date()
      };
    }
    trainUpdate.lastUpdated = new Date();

    await trainUpdate.save();

    // Emit real-time update
    const io = req.app.get('io');
    io.emit('train_status_update', {
      trainNumber,
      trainName: trainUpdate.trainName,
      status,
      delayMinutes,
      currentLocation: trainUpdate.currentLocation,
      lastUpdated: trainUpdate.lastUpdated
    });

    res.json({
      message: 'Train status updated successfully',
      trainUpdate
    });
  } catch (error) {
    console.error('Update train status error:', error);
    res.status(500).json({ message: 'Server error while updating train status' });
  }
});

// @route   POST /api/train-updates/:trainNumber/announcements
// @desc    Add announcement to train
// @access  Private (Admin/Customer Service Executives)
router.post('/:trainNumber/announcements', auth, [
  body('message').trim().isLength({ min: 5, max: 500 }).withMessage('Message must be between 5 and 500 characters'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority level')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { message, priority = 'medium' } = req.body;
    const trainNumber = req.params.trainNumber;

    const trainUpdate = await TrainUpdate.findOne({ trainNumber });
    if (!trainUpdate) {
      return res.status(404).json({ message: 'Train update not found' });
    }

    const announcement = {
      message,
      priority,
      timestamp: new Date(),
      isActive: true
    };

    trainUpdate.announcements.push(announcement);
    trainUpdate.lastUpdated = new Date();

    await trainUpdate.save();

    // Emit real-time announcement
    const io = req.app.get('io');
    io.emit('train_announcement', {
      trainNumber,
      trainName: trainUpdate.trainName,
      announcement
    });

    res.json({
      message: 'Announcement added successfully',
      announcement
    });
  } catch (error) {
    console.error('Add announcement error:', error);
    res.status(500).json({ message: 'Server error while adding announcement' });
  }
});

// @route   GET /api/train-updates/search/route
// @desc    Search trains by route
// @access  Private
router.get('/search/route', auth, [
  query('from').trim().notEmpty().withMessage('From station code is required'),
  query('to').trim().notEmpty().withMessage('To station code is required'),
  query('date').optional().isISO8601().withMessage('Invalid date format')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { from, to, date } = req.query;

    const filter = {
      'route.from.code': from,
      'route.to.code': to
    };

    // If date is provided, filter by journey date
    if (date) {
      const journeyDate = new Date(date);
      const startOfDay = new Date(journeyDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(journeyDate.setHours(23, 59, 59, 999));
      
      filter['route.from.scheduledTime'] = {
        $gte: startOfDay,
        $lte: endOfDay
      };
    }

    const trains = await TrainUpdate.find(filter)
      .sort({ 'route.from.scheduledTime': 1 })
      .limit(50);

    res.json({
      trains,
      searchCriteria: { from, to, date }
    });
  } catch (error) {
    console.error('Search trains by route error:', error);
    res.status(500).json({ message: 'Server error while searching trains' });
  }
});

// @route   GET /api/train-updates/stats/delays
// @desc    Get delay statistics
// @access  Private (Admin/Customer Service Executives)
router.get('/stats/delays', auth, async (req, res) => {
  try {
    const delayStats = await TrainUpdate.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgDelay: { $avg: '$delayMinutes' },
          maxDelay: { $max: '$delayMinutes' }
        }
      }
    ]);

    const totalTrains = await TrainUpdate.countDocuments();
    const delayedTrains = await TrainUpdate.countDocuments({ status: 'delayed' });
    const cancelledTrains = await TrainUpdate.countDocuments({ status: 'cancelled' });

    res.json({
      statusBreakdown: delayStats,
      summary: {
        totalTrains,
        delayedTrains,
        cancelledTrains,
        onTimePercentage: ((totalTrains - delayedTrains - cancelledTrains) / totalTrains * 100).toFixed(2)
      }
    });
  } catch (error) {
    console.error('Get delay stats error:', error);
    res.status(500).json({ message: 'Server error while fetching delay statistics' });
  }
});

module.exports = router;