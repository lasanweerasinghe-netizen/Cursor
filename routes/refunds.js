const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Helper function to generate refund ID
const generateRefundId = () => {
    const prefix = 'RF';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${timestamp}${random}`;
};

// Calculate refund amount based on business rules
const calculateRefundAmount = (totalAmount, daysBeforeTravel) => {
    let refundPercentage = 1.0; // 100% by default
    let processingFee = 0;

    if (daysBeforeTravel < 1) {
        refundPercentage = 0.1; // 10% for same day cancellation
        processingFee = totalAmount * 0.05;
    } else if (daysBeforeTravel < 3) {
        refundPercentage = 0.5; // 50% for cancellation 1-2 days before
        processingFee = totalAmount * 0.03;
    } else if (daysBeforeTravel < 7) {
        refundPercentage = 0.8; // 80% for cancellation 3-6 days before
        processingFee = totalAmount * 0.02;
    } else {
        refundPercentage = 0.95; // 95% for cancellation 7+ days before
        processingFee = totalAmount * 0.01;
    }

    const refundAmount = totalAmount * refundPercentage;
    const finalAmount = Math.max(0, refundAmount - processingFee);

    return {
        refundAmount,
        processingFee,
        finalAmount,
        refundPercentage
    };
};

// Request refund
router.post('/', auth.authenticate, async (req, res) => {
    try {
        const { booking_id, concern_id, refund_reason, bank_details } = req.body;

        if (!booking_id || !refund_reason) {
            return res.status(400).json({
                success: false,
                message: 'Booking ID and refund reason are required'
            });
        }

        // Get booking details
        const bookings = await database.query(
            `SELECT b.*, t.train_name, t.source_station, t.destination_station
             FROM bookings b
             LEFT JOIN trains t ON b.train_id = t.id
             WHERE b.id = ? AND b.user_id = ?`,
            [booking_id, req.user.id]
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        const booking = bookings[0];

        // Check if booking is eligible for refund
        if (booking.booking_status === 'refunded') {
            return res.status(400).json({
                success: false,
                message: 'This booking has already been refunded'
            });
        }

        if (booking.booking_status === 'cancelled') {
            return res.status(400).json({
                success: false,
                message: 'Cannot refund a cancelled booking'
            });
        }

        // Check if refund already exists
        const existingRefund = await database.query(
            'SELECT id FROM refunds WHERE booking_id = ? AND refund_status NOT IN ("rejected", "completed")',
            [booking_id]
        );

        if (existingRefund.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'A refund request already exists for this booking'
            });
        }

        // Calculate refund amount
        const travelDate = new Date(booking.travel_date);
        const today = new Date();
        const daysBeforeTravel = Math.ceil((travelDate - today) / (1000 * 60 * 60 * 24));
        
        const refundCalculation = calculateRefundAmount(parseFloat(booking.total_amount), daysBeforeTravel);

        // Generate refund ID
        const refundId = generateRefundId();

        // Create refund request
        const result = await database.query(
            `INSERT INTO refunds 
             (refund_id, booking_id, concern_id, requested_by, refund_amount, refund_reason, 
              processing_fee, final_amount, bank_details) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                refundId, 
                booking_id, 
                concern_id || null, 
                req.user.id,
                refundCalculation.refundAmount,
                refund_reason,
                refundCalculation.processingFee,
                refundCalculation.finalAmount,
                bank_details ? JSON.stringify(bank_details) : null
            ]
        );

        // Get the created refund with details
        const refund = await database.query(
            `SELECT r.*, b.booking_reference, b.passenger_name, b.total_amount as booking_amount,
                    u.full_name as requested_by_name
             FROM refunds r
             LEFT JOIN bookings b ON r.booking_id = b.id
             LEFT JOIN users u ON r.requested_by = u.id
             WHERE r.id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Refund request submitted successfully',
            data: {
                refund: refund[0],
                calculation: refundCalculation
            }
        });
    } catch (error) {
        console.error('Create refund error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to submit refund request'
        });
    }
});

// Get refunds (role-based)
router.get('/', auth.authenticate, async (req, res) => {
    try {
        const { status, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereClause = '';
        const params = [];
        
        // Role-based filtering
        if (req.user.role === 'passenger') {
            whereClause = 'WHERE r.requested_by = ?';
            params.push(req.user.id);
        }
        
        if (status) {
            whereClause += whereClause ? ' AND r.refund_status = ?' : 'WHERE r.refund_status = ?';
            params.push(status);
        }

        // Get refunds
        const refunds = await database.query(
            `SELECT r.*, b.booking_reference, b.passenger_name, b.total_amount as booking_amount,
                    b.travel_date, t.train_name, t.train_number,
                    u.full_name as requested_by_name, cs.full_name as processed_by_name
             FROM refunds r
             LEFT JOIN bookings b ON r.booking_id = b.id
             LEFT JOIN trains t ON b.train_id = t.id
             LEFT JOIN users u ON r.requested_by = u.id
             LEFT JOIN users cs ON r.processed_by = cs.id
             ${whereClause}
             ORDER BY r.requested_at DESC
             LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const totalResult = await database.query(
            `SELECT COUNT(*) as total FROM refunds r ${whereClause}`,
            params
        );

        const total = totalResult[0].total;
        const totalPages = Math.ceil(total / limit);

        res.json({
            success: true,
            data: {
                refunds,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages
                }
            }
        });
    } catch (error) {
        console.error('Get refunds error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch refunds'
        });
    }
});

// Get specific refund
router.get('/:id', auth.authenticate, async (req, res) => {
    try {
        const refundId = req.params.id;
        
        let whereClause = 'WHERE r.id = ?';
        const params = [refundId];
        
        if (req.user.role === 'passenger') {
            whereClause += ' AND r.requested_by = ?';
            params.push(req.user.id);
        }

        const refunds = await database.query(
            `SELECT r.*, b.booking_reference, b.passenger_name, b.total_amount as booking_amount,
                    b.travel_date, b.seat_numbers,
                    t.train_name, t.train_number, t.source_station, t.destination_station,
                    u.full_name as requested_by_name, u.email as requested_by_email,
                    cs.full_name as processed_by_name
             FROM refunds r
             LEFT JOIN bookings b ON r.booking_id = b.id
             LEFT JOIN trains t ON b.train_id = t.id
             LEFT JOIN users u ON r.requested_by = u.id
             LEFT JOIN users cs ON r.processed_by = cs.id
             ${whereClause}`,
            params
        );

        if (refunds.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Refund not found'
            });
        }

        res.json({
            success: true,
            data: refunds[0]
        });
    } catch (error) {
        console.error('Get refund error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch refund'
        });
    }
});

// Process refund (Customer Service/Admin only)
router.put('/:id/process', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const refundId = req.params.id;
        const { status, notes, transaction_id } = req.body;

        const validStatuses = ['approved', 'rejected', 'processed', 'completed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid refund status'
            });
        }

        // Get current refund
        const refunds = await database.query(
            'SELECT * FROM refunds WHERE id = ?',
            [refundId]
        );

        if (refunds.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Refund not found'
            });
        }

        const refund = refunds[0];

        // Update refund
        const updateFields = ['refund_status = ?', 'processed_by = ?'];
        const updateParams = [status, req.user.id];

        if (notes) {
            updateFields.push('notes = ?');
            updateParams.push(notes);
        }

        if (transaction_id) {
            updateFields.push('transaction_id = ?');
            updateParams.push(transaction_id);
        }

        if (status === 'processed') {
            updateFields.push('processed_at = CURRENT_TIMESTAMP');
        } else if (status === 'completed') {
            updateFields.push('completed_at = CURRENT_TIMESTAMP');
        }

        updateParams.push(refundId);

        await database.query(
            `UPDATE refunds SET ${updateFields.join(', ')} WHERE id = ?`,
            updateParams
        );

        // Update booking status if refund is approved/completed
        if (status === 'completed') {
            await database.query(
                'UPDATE bookings SET booking_status = "refunded", payment_status = "refunded" WHERE id = ?',
                [refund.booking_id]
            );
        }

        // Create notification for the customer
        await database.query(
            `INSERT INTO notifications (user_id, title, message, type, related_id) 
             VALUES (?, ?, ?, 'refund_update', ?)`,
            [
                refund.requested_by,
                `Refund ${status}`,
                `Your refund request ${refund.refund_id} has been ${status}. ${notes || ''}`,
                refundId
            ]
        );

        res.json({
            success: true,
            message: `Refund ${status} successfully`
        });
    } catch (error) {
        console.error('Process refund error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to process refund'
        });
    }
});

// Get refund statistics
router.get('/stats/summary', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const stats = await database.query(`
            SELECT 
                COUNT(*) as total_refunds,
                SUM(CASE WHEN refund_status = 'requested' THEN 1 ELSE 0 END) as pending_refunds,
                SUM(CASE WHEN refund_status = 'approved' THEN 1 ELSE 0 END) as approved_refunds,
                SUM(CASE WHEN refund_status = 'processed' THEN 1 ELSE 0 END) as processed_refunds,
                SUM(CASE WHEN refund_status = 'completed' THEN 1 ELSE 0 END) as completed_refunds,
                SUM(CASE WHEN refund_status = 'rejected' THEN 1 ELSE 0 END) as rejected_refunds,
                SUM(CASE WHEN refund_status = 'completed' THEN final_amount ELSE 0 END) as total_refunded_amount,
                AVG(CASE WHEN refund_status = 'completed' THEN final_amount ELSE NULL END) as avg_refund_amount
            FROM refunds
            WHERE requested_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);

        res.json({
            success: true,
            data: stats[0]
        });
    } catch (error) {
        console.error('Get refund stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch refund statistics'
        });
    }
});

module.exports = router;