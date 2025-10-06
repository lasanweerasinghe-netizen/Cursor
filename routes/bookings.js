const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Helper function to generate booking reference
const generateBookingReference = () => {
    const prefix = 'BK';
    const timestamp = Date.now().toString();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${timestamp.slice(-8)}${random}`;
};

// Get user's bookings
router.get('/', auth.authenticate, async (req, res) => {
    try {
        const { status, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereClause = 'WHERE b.user_id = ?';
        const params = [req.user.id];
        
        if (status) {
            whereClause += ' AND b.booking_status = ?';
            params.push(status);
        }

        const bookings = await database.query(
            `SELECT b.*, t.train_name, t.train_number, t.source_station, t.destination_station,
                    t.departure_time, t.arrival_time
             FROM bookings b
             LEFT JOIN trains t ON b.train_id = t.id
             ${whereClause}
             ORDER BY b.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const totalResult = await database.query(
            `SELECT COUNT(*) as total FROM bookings b ${whereClause}`,
            params
        );

        const total = totalResult[0].total;
        const totalPages = Math.ceil(total / limit);

        res.json({
            success: true,
            data: {
                bookings,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages
                }
            }
        });
    } catch (error) {
        console.error('Get bookings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch bookings'
        });
    }
});

// Get specific booking details
router.get('/:id', auth.authenticate, async (req, res) => {
    try {
        const bookingId = req.params.id;
        
        let whereClause = 'WHERE b.id = ?';
        const params = [bookingId];
        
        // Regular users can only see their own bookings
        if (req.user.role === 'passenger') {
            whereClause += ' AND b.user_id = ?';
            params.push(req.user.id);
        }

        const bookings = await database.query(
            `SELECT b.*, t.train_name, t.train_number, t.source_station, t.destination_station,
                    t.departure_time, t.arrival_time, u.full_name as booked_by_name, u.email as booked_by_email
             FROM bookings b
             LEFT JOIN trains t ON b.train_id = t.id
             LEFT JOIN users u ON b.user_id = u.id
             ${whereClause}`,
            params
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        const booking = bookings[0];
        
        // Parse seat numbers
        if (booking.seat_numbers) {
            try {
                booking.seat_numbers = JSON.parse(booking.seat_numbers);
            } catch (error) {
                booking.seat_numbers = [];
            }
        }

        // Get related concerns if any
        const concerns = await database.query(
            `SELECT id, concern_id, subject, status, created_at 
             FROM customer_concerns 
             WHERE booking_id = ? 
             ORDER BY created_at DESC`,
            [bookingId]
        );

        booking.concerns = concerns;

        // Get refund requests if any
        const refunds = await database.query(
            `SELECT id, refund_id, refund_status, final_amount, requested_at 
             FROM refunds 
             WHERE booking_id = ? 
             ORDER BY requested_at DESC`,
            [bookingId]
        );

        booking.refunds = refunds;

        res.json({
            success: true,
            data: booking
        });
    } catch (error) {
        console.error('Get booking error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch booking details'
        });
    }
});

// Search bookings (for customer service)
router.get('/search/all', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const { booking_reference, passenger_name, email, phone, train_number, date } = req.query;
        
        let whereClause = 'WHERE 1=1';
        const params = [];
        
        if (booking_reference) {
            whereClause += ' AND b.booking_reference LIKE ?';
            params.push(`%${booking_reference}%`);
        }
        
        if (passenger_name) {
            whereClause += ' AND (b.passenger_name LIKE ? OR u.full_name LIKE ?)';
            params.push(`%${passenger_name}%`, `%${passenger_name}%`);
        }
        
        if (email) {
            whereClause += ' AND (b.passenger_email LIKE ? OR u.email LIKE ?)';
            params.push(`%${email}%`, `%${email}%`);
        }
        
        if (phone) {
            whereClause += ' AND (b.passenger_phone LIKE ? OR u.phone LIKE ?)';
            params.push(`%${phone}%`, `%${phone}%`);
        }
        
        if (train_number) {
            whereClause += ' AND t.train_number LIKE ?';
            params.push(`%${train_number}%`);
        }
        
        if (date) {
            whereClause += ' AND b.travel_date = ?';
            params.push(date);
        }

        const bookings = await database.query(
            `SELECT b.*, t.train_name, t.train_number, t.source_station, t.destination_station,
                    t.departure_time, t.arrival_time, u.full_name as booked_by_name, u.email as booked_by_email
             FROM bookings b
             LEFT JOIN trains t ON b.train_id = t.id
             LEFT JOIN users u ON b.user_id = u.id
             ${whereClause}
             ORDER BY b.created_at DESC
             LIMIT 50`,
            params
        );

        res.json({
            success: true,
            data: bookings
        });
    } catch (error) {
        console.error('Search bookings error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search bookings'
        });
    }
});

// Cancel booking
router.put('/:id/cancel', auth.authenticate, async (req, res) => {
    try {
        const bookingId = req.params.id;
        const { reason } = req.body;
        
        let whereClause = 'WHERE id = ?';
        const params = [bookingId];
        
        // Regular users can only cancel their own bookings
        if (req.user.role === 'passenger') {
            whereClause += ' AND user_id = ?';
            params.push(req.user.id);
        }

        // Get booking details
        const bookings = await database.query(
            `SELECT * FROM bookings ${whereClause}`,
            params
        );

        if (bookings.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            });
        }

        const booking = bookings[0];

        if (booking.booking_status === 'cancelled') {
            return res.status(400).json({
                success: false,
                message: 'Booking is already cancelled'
            });
        }

        if (booking.booking_status === 'refunded') {
            return res.status(400).json({
                success: false,
                message: 'Cannot cancel a refunded booking'
            });
        }

        // Update booking status
        await database.query(
            'UPDATE bookings SET booking_status = "cancelled" WHERE id = ?',
            [bookingId]
        );

        // Update train available seats
        const seatCount = booking.seat_numbers ? JSON.parse(booking.seat_numbers).length : 1;
        await database.query(
            'UPDATE trains SET available_seats = available_seats + ? WHERE id = ?',
            [seatCount, booking.train_id]
        );

        // Create notification
        await database.query(
            `INSERT INTO notifications (user_id, title, message, type, related_id) 
             VALUES (?, ?, ?, 'booking_update', ?)`,
            [
                booking.user_id,
                'Booking Cancelled',
                `Your booking ${booking.booking_reference} has been cancelled. ${reason || ''}`,
                bookingId
            ]
        );

        res.json({
            success: true,
            message: 'Booking cancelled successfully'
        });
    } catch (error) {
        console.error('Cancel booking error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to cancel booking'
        });
    }
});

// Get booking statistics
router.get('/stats/summary', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const stats = await database.query(`
            SELECT 
                COUNT(*) as total_bookings,
                SUM(CASE WHEN booking_status = 'confirmed' THEN 1 ELSE 0 END) as confirmed_bookings,
                SUM(CASE WHEN booking_status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_bookings,
                SUM(CASE WHEN booking_status = 'refunded' THEN 1 ELSE 0 END) as refunded_bookings,
                SUM(CASE WHEN booking_status = 'pending' THEN 1 ELSE 0 END) as pending_bookings,
                SUM(CASE WHEN booking_status = 'confirmed' THEN total_amount ELSE 0 END) as total_revenue,
                AVG(CASE WHEN booking_status = 'confirmed' THEN total_amount ELSE NULL END) as avg_booking_value
            FROM bookings
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);

        // Get bookings by date for the last 7 days
        const dailyBookings = await database.query(`
            SELECT DATE(created_at) as booking_date, 
                   COUNT(*) as booking_count,
                   SUM(total_amount) as daily_revenue
            FROM bookings
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
            AND booking_status = 'confirmed'
            GROUP BY DATE(created_at)
            ORDER BY booking_date
        `);

        res.json({
            success: true,
            data: {
                overview: stats[0],
                dailyBookings
            }
        });
    } catch (error) {
        console.error('Get booking stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch booking statistics'
        });
    }
});

module.exports = router;