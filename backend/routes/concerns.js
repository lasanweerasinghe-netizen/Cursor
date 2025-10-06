const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Concern = require('../models/Concern');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/concerns
// @desc    Create a new concern
// @access  Private (Passengers)
router.post('/', auth, authorize('passenger'), [
  body('bookingId').notEmpty().withMessage('Booking ID is required'),
  body('concernType').isIn(['booking_issue', 'refund_request', 'train_delay', 'cancellation', 'general_inquiry', 'complaint']).withMessage('Invalid concern type'),
  body('subject').trim().isLength({ min: 5, max: 100 }).withMessage('Subject must be between 5 and 100 characters'),
  body('description').trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be between 10 and 1000 characters'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority level')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { bookingId, concernType, subject, description, priority = 'medium' } = req.body;

    // Verify booking exists and belongs to user
    const booking = await Booking.findOne({ 
      bookingId, 
      passengerId: req.user._id 
    });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found or does not belong to you' });
    }

    // Create concern
    const concern = new Concern({
      passengerId: req.user._id,
      bookingId,
      concernType,
      priority,
      subject,
      description,
      status: 'open'
    });

    await concern.save();

    // Emit real-time notification to customer service executives
    const io = req.app.get('io');
    io.emit('new_concern', {
      concernId: concern._id,
      passengerName: `${req.user.firstName} ${req.user.lastName}`,
      concernType,
      priority,
      subject,
      createdAt: concern.createdAt
    });

    res.status(201).json({
      message: 'Concern submitted successfully',
      concern: {
        id: concern._id,
        concernId: concern._id,
        concernType: concern.concernType,
        priority: concern.priority,
        subject: concern.subject,
        status: concern.status,
        createdAt: concern.createdAt
      }
    });
  } catch (error) {
    console.error('Create concern error:', error);
    res.status(500).json({ message: 'Server error while creating concern' });
  }
});

// @route   GET /api/concerns
// @desc    Get concerns (filtered by user role)
// @access  Private
router.get('/', auth, [
  query('status').optional().isIn(['open', 'in_progress', 'resolved', 'closed']).withMessage('Invalid status'),
  query('concernType').optional().isIn(['booking_issue', 'refund_request', 'train_delay', 'cancellation', 'general_inquiry', 'complaint']).withMessage('Invalid concern type'),
  query('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, concernType, priority, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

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

    // Apply additional filters
    if (status) filter.status = status;
    if (concernType) filter.concernType = concernType;
    if (priority) filter.priority = priority;

    const concerns = await Concern.find(filter)
      .populate('passengerId', 'firstName lastName email')
      .populate('assignedTo', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Concern.countDocuments(filter);

    res.json({
      concerns,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get concerns error:', error);
    res.status(500).json({ message: 'Server error while fetching concerns' });
  }
});

// @route   GET /api/concerns/:id
// @desc    Get a specific concern
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const concern = await Concern.findById(req.params.id)
      .populate('passengerId', 'firstName lastName email phone')
      .populate('assignedTo', 'firstName lastName email')
      .populate('messages.senderId', 'firstName lastName role');

    if (!concern) {
      return res.status(404).json({ message: 'Concern not found' });
    }

    // Check access permissions
    if (req.user.role === 'passenger' && concern.passengerId._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ concern });
  } catch (error) {
    console.error('Get concern error:', error);
    res.status(500).json({ message: 'Server error while fetching concern' });
  }
});

// @route   PUT /api/concerns/:id/assign
// @desc    Assign concern to a customer service executive
// @access  Private (Customer Service Executives)
router.put('/:id/assign', auth, authorize('customer_service_executive'), [
  body('assignedTo').isMongoId().withMessage('Valid assigned user ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { assignedTo } = req.body;
    const concernId = req.params.id;

    // Verify the assigned user is a customer service executive
    const assignedUser = await User.findById(assignedTo);
    if (!assignedUser || assignedUser.role !== 'customer_service_executive') {
      return res.status(400).json({ message: 'Assigned user must be a customer service executive' });
    }

    const concern = await Concern.findByIdAndUpdate(
      concernId,
      { 
        assignedTo,
        status: 'in_progress'
      },
      { new: true }
    ).populate('passignedId', 'firstName lastName email')
     .populate('assignedTo', 'firstName lastName email');

    if (!concern) {
      return res.status(404).json({ message: 'Concern not found' });
    }

    // Emit real-time update
    const io = req.app.get('io');
    io.to(`concern_${concernId}`).emit('concern_assigned', {
      concernId,
      assignedTo: {
        id: assignedUser._id,
        name: `${assignedUser.firstName} ${assignedUser.lastName}`
      }
    });

    res.json({
      message: 'Concern assigned successfully',
      concern
    });
  } catch (error) {
    console.error('Assign concern error:', error);
    res.status(500).json({ message: 'Server error while assigning concern' });
  }
});

// @route   PUT /api/concerns/:id/status
// @desc    Update concern status
// @access  Private (Customer Service Executives)
router.put('/:id/status', auth, authorize('customer_service_executive'), [
  body('status').isIn(['open', 'in_progress', 'resolved', 'closed']).withMessage('Invalid status'),
  body('resolution').optional().trim().isLength({ min: 10 }).withMessage('Resolution must be at least 10 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, resolution } = req.body;
    const concernId = req.params.id;

    const updateData = { status };
    if (resolution) {
      updateData.resolution = resolution;
      updateData.resolutionDate = new Date();
    }

    const concern = await Concern.findByIdAndUpdate(
      concernId,
      updateData,
      { new: true }
    ).populate('passengerId', 'firstName lastName email')
     .populate('assignedTo', 'firstName lastName email');

    if (!concern) {
      return res.status(404).json({ message: 'Concern not found' });
    }

    // Emit real-time update
    const io = req.app.get('io');
    io.to(`concern_${concernId}`).emit('concern_status_update', {
      concernId,
      status,
      resolution,
      updatedAt: concern.updatedAt
    });

    res.json({
      message: 'Concern status updated successfully',
      concern
    });
  } catch (error) {
    console.error('Update concern status error:', error);
    res.status(500).json({ message: 'Server error while updating concern status' });
  }
});

// @route   POST /api/concerns/:id/messages
// @desc    Add message to concern
// @access  Private
router.post('/:id/messages', auth, [
  body('message').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters'),
  body('isInternal').optional().isBoolean().withMessage('isInternal must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { message, isInternal = false } = req.body;
    const concernId = req.params.id;

    const concern = await Concern.findById(concernId);
    if (!concern) {
      return res.status(404).json({ message: 'Concern not found' });
    }

    // Check access permissions
    if (req.user.role === 'passenger' && concern.passengerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Add message
    const newMessage = {
      senderId: req.user._id,
      message,
      isInternal
    };

    concern.messages.push(newMessage);
    await concern.save();

    // Emit real-time message
    const io = req.app.get('io');
    io.to(`concern_${concernId}`).emit('new_message', {
      concernId,
      message: newMessage,
      sender: {
        id: req.user._id,
        name: `${req.user.firstName} ${req.user.lastName}`,
        role: req.user.role
      }
    });

    res.json({
      message: 'Message added successfully',
      newMessage
    });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({ message: 'Server error while adding message' });
  }
});

module.exports = router;