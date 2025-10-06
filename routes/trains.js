const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Get all trains with real-time status
router.get('/', async (req, res) => {
    try {
        const { source, destination, date, status } = req.query;
        
        let whereClause = 'WHERE t.status != "cancelled"';
        const params = [];
        
        if (source) {
            whereClause += ' AND t.source_station LIKE ?';
            params.push(`%${source}%`);
        }
        
        if (destination) {
            whereClause += ' AND t.destination_station LIKE ?';
            params.push(`%${destination}%`);
        }
        
        if (status) {
            whereClause += ' AND t.status = ?';
            params.push(status);
        }

        const trains = await database.query(
            `SELECT t.*, 
                    COALESCE(AVG(cr.rating), 0) as avg_rating,
                    COUNT(cr.id) as review_count
             FROM trains t
             LEFT JOIN customer_reviews cr ON t.id = cr.train_id AND cr.is_published = TRUE
             ${whereClause}
             GROUP BY t.id
             ORDER BY t.departure_time`,
            params
        );

        // Get latest status updates for each train
        for (let train of trains) {
            const statusUpdates = await database.query(
                `SELECT * FROM train_status_updates 
                 WHERE train_id = ? AND is_active = TRUE 
                 ORDER BY created_at DESC LIMIT 5`,
                [train.id]
            );
            train.status_updates = statusUpdates;
        }

        res.json({
            success: true,
            data: trains
        });
    } catch (error) {
        console.error('Get trains error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch trains'
        });
    }
});

// Get specific train details
router.get('/:id', async (req, res) => {
    try {
        const trainId = req.params.id;

        const trains = await database.query(
            `SELECT t.*, 
                    COALESCE(AVG(cr.rating), 0) as avg_rating,
                    COUNT(cr.id) as review_count,
                    COALESCE(AVG(cr.service_rating), 0) as avg_service_rating,
                    COALESCE(AVG(cr.cleanliness_rating), 0) as avg_cleanliness_rating,
                    COALESCE(AVG(cr.punctuality_rating), 0) as avg_punctuality_rating
             FROM trains t
             LEFT JOIN customer_reviews cr ON t.id = cr.train_id AND cr.is_published = TRUE
             WHERE t.id = ?
             GROUP BY t.id`,
            [trainId]
        );

        if (trains.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Train not found'
            });
        }

        // Get status updates
        const statusUpdates = await database.query(
            `SELECT tsu.*, u.full_name as created_by_name
             FROM train_status_updates tsu
             LEFT JOIN users u ON tsu.created_by = u.id
             WHERE tsu.train_id = ? AND tsu.is_active = TRUE
             ORDER BY tsu.created_at DESC`,
            [trainId]
        );

        // Get recent reviews
        const reviews = await database.query(
            `SELECT cr.*, u.full_name as reviewer_name
             FROM customer_reviews cr
             LEFT JOIN users u ON cr.user_id = u.id
             WHERE cr.train_id = ? AND cr.is_published = TRUE
             ORDER BY cr.created_at DESC
             LIMIT 10`,
            [trainId]
        );

        const train = trains[0];
        train.status_updates = statusUpdates;
        train.recent_reviews = reviews;

        res.json({
            success: true,
            data: train
        });
    } catch (error) {
        console.error('Get train error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch train details'
        });
    }
});

// Add train status update (Admin/Customer Service only)
router.post('/:id/status', auth.authenticate, auth.authorize(['admin', 'customer_service']), async (req, res) => {
    try {
        const trainId = req.params.id;
        const { status_type, current_status, delay_minutes = 0, reason, platform_number, estimated_time } = req.body;

        if (!status_type || !current_status) {
            return res.status(400).json({
                success: false,
                message: 'Status type and current status are required'
            });
        }

        // Deactivate previous status updates of the same type
        await database.query(
            'UPDATE train_status_updates SET is_active = FALSE WHERE train_id = ? AND status_type = ?',
            [trainId, status_type]
        );

        // Add new status update
        const result = await database.query(
            `INSERT INTO train_status_updates 
             (train_id, status_type, current_status, delay_minutes, reason, platform_number, estimated_time, created_by) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [trainId, status_type, current_status, delay_minutes, reason, platform_number, estimated_time, req.user.id]
        );

        // Update train's main status if needed
        if (status_type === 'general') {
            await database.query(
                'UPDATE trains SET status = ? WHERE id = ?',
                [current_status, trainId]
            );
        }

        // Notify passengers with bookings on this train
        const passengers = await database.query(
            `SELECT DISTINCT b.user_id 
             FROM bookings b 
             WHERE b.train_id = ? AND b.booking_status = 'confirmed'
             AND b.travel_date >= CURDATE()`,
            [trainId]
        );

        for (let passenger of passengers) {
            await database.query(
                `INSERT INTO notifications (user_id, title, message, type, related_id) 
                 VALUES (?, ?, ?, 'train_update', ?)`,
                [
                    passenger.user_id,
                    'Train Status Update',
                    `Status update for your train: ${current_status}. ${reason || ''}`,
                    trainId
                ]
            );
        }

        res.status(201).json({
            success: true,
            message: 'Status update added successfully'
        });
    } catch (error) {
        console.error('Add status update error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to add status update'
        });
    }
});

// Search trains
router.get('/search/routes', async (req, res) => {
    try {
        const { from, to, date } = req.query;

        if (!from || !to) {
            return res.status(400).json({
                success: false,
                message: 'From and to stations are required'
            });
        }

        const trains = await database.query(
            `SELECT t.*, 
                    COALESCE(AVG(cr.rating), 0) as avg_rating,
                    COUNT(cr.id) as review_count
             FROM trains t
             LEFT JOIN customer_reviews cr ON t.id = cr.train_id AND cr.is_published = TRUE
             WHERE t.source_station LIKE ? AND t.destination_station LIKE ?
             AND t.status = 'active'
             GROUP BY t.id
             ORDER BY t.departure_time`,
            [`%${from}%`, `%${to}%`]
        );

        // Add availability check if date is provided
        if (date) {
            for (let train of trains) {
                const bookedSeats = await database.query(
                    `SELECT COALESCE(SUM(JSON_LENGTH(seat_numbers)), 0) as booked_seats
                     FROM bookings 
                     WHERE train_id = ? AND travel_date = ? AND booking_status = 'confirmed'`,
                    [train.id, date]
                );
                
                train.available_seats_for_date = train.total_seats - (bookedSeats[0].booked_seats || 0);
            }
        }

        res.json({
            success: true,
            data: trains
        });
    } catch (error) {
        console.error('Search trains error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to search trains'
        });
    }
});

// Get train schedule
router.get('/:id/schedule', async (req, res) => {
    try {
        const trainId = req.params.id;
        const { date } = req.query;

        const train = await database.query(
            'SELECT * FROM trains WHERE id = ?',
            [trainId]
        );

        if (train.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Train not found'
            });
        }

        // Get bookings for specific date if provided
        let bookingInfo = {};
        if (date) {
            const bookings = await database.query(
                `SELECT COUNT(*) as booking_count, 
                        COALESCE(SUM(JSON_LENGTH(seat_numbers)), 0) as booked_seats
                 FROM bookings 
                 WHERE train_id = ? AND travel_date = ? AND booking_status = 'confirmed'`,
                [trainId, date]
            );

            bookingInfo = {
                date,
                bookings: bookings[0].booking_count || 0,
                bookedSeats: bookings[0].booked_seats || 0,
                availableSeats: train[0].total_seats - (bookings[0].booked_seats || 0)
            };
        }

        res.json({
            success: true,
            data: {
                train: train[0],
                bookingInfo
            }
        });
    } catch (error) {
        console.error('Get schedule error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch train schedule'
        });
    }
});

module.exports = router;