const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Submit review
router.post('/', auth.authenticate, async (req, res) => {
    try {
        const { 
            booking_id, 
            train_id, 
            rating, 
            review_title, 
            review_text, 
            service_rating, 
            cleanliness_rating, 
            punctuality_rating 
        } = req.body;

        if (!train_id || !rating || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: 'Train ID and valid rating (1-5) are required'
            });
        }

        // Verify user has booking for this train (if booking_id provided)
        if (booking_id) {
            const bookings = await database.query(
                'SELECT id FROM bookings WHERE id = ? AND user_id = ? AND train_id = ?',
                [booking_id, req.user.id, train_id]
            );

            if (bookings.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid booking or you do not have permission to review this booking'
                });
            }
        }

        // Check if user has already reviewed this train for this booking
        let existingReview = [];
        if (booking_id) {
            existingReview = await database.query(
                'SELECT id FROM customer_reviews WHERE user_id = ? AND booking_id = ?',
                [req.user.id, booking_id]
            );
        } else {
            existingReview = await database.query(
                'SELECT id FROM customer_reviews WHERE user_id = ? AND train_id = ? AND booking_id IS NULL',
                [req.user.id, train_id]
            );
        }

        if (existingReview.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'You have already reviewed this train/booking'
            });
        }

        // Create review
        const result = await database.query(
            `INSERT INTO customer_reviews 
             (user_id, booking_id, train_id, rating, review_title, review_text, 
              service_rating, cleanliness_rating, punctuality_rating) 
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.id, 
                booking_id || null, 
                train_id, 
                rating, 
                review_title, 
                review_text,
                service_rating, 
                cleanliness_rating, 
                punctuality_rating
            ]
        );

        // Get the created review with user details
        const review = await database.query(
            `SELECT cr.*, u.full_name as reviewer_name,
                    t.train_name, t.train_number
             FROM customer_reviews cr
             LEFT JOIN users u ON cr.user_id = u.id
             LEFT JOIN trains t ON cr.train_id = t.id
             WHERE cr.id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Review submitted successfully',
            data: review[0]
        });
    } catch (error) {
        console.error('Submit review error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to submit review'
        });
    }
});

// Get reviews (with filtering)
router.get('/', async (req, res) => {
    try {
        const { train_id, user_id, rating, verified_only, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereClause = 'WHERE cr.is_published = TRUE';
        const params = [];
        
        if (train_id) {
            whereClause += ' AND cr.train_id = ?';
            params.push(train_id);
        }
        
        if (user_id) {
            whereClause += ' AND cr.user_id = ?';
            params.push(user_id);
        }
        
        if (rating) {
            whereClause += ' AND cr.rating = ?';
            params.push(rating);
        }
        
        if (verified_only === 'true') {
            whereClause += ' AND cr.is_verified = TRUE';
        }

        const reviews = await database.query(
            `SELECT cr.*, u.full_name as reviewer_name,
                    t.train_name, t.train_number, t.source_station, t.destination_station,
                    b.booking_reference, b.travel_date
             FROM customer_reviews cr
             LEFT JOIN users u ON cr.user_id = u.id
             LEFT JOIN trains t ON cr.train_id = t.id
             LEFT JOIN bookings b ON cr.booking_id = b.id
             ${whereClause}
             ORDER BY cr.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const totalResult = await database.query(
            `SELECT COUNT(*) as total FROM customer_reviews cr ${whereClause}`,
            params
        );

        const total = totalResult[0].total;
        const totalPages = Math.ceil(total / limit);

        res.json({
            success: true,
            data: {
                reviews,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages
                }
            }
        });
    } catch (error) {
        console.error('Get reviews error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch reviews'
        });
    }
});

// Get user's reviews
router.get('/my-reviews', auth.authenticate, async (req, res) => {
    try {
        const reviews = await database.query(
            `SELECT cr.*, t.train_name, t.train_number, t.source_station, t.destination_station,
                    b.booking_reference, b.travel_date
             FROM customer_reviews cr
             LEFT JOIN trains t ON cr.train_id = t.id
             LEFT JOIN bookings b ON cr.booking_id = b.id
             WHERE cr.user_id = ?
             ORDER BY cr.created_at DESC`,
            [req.user.id]
        );

        res.json({
            success: true,
            data: reviews
        });
    } catch (error) {
        console.error('Get my reviews error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch your reviews'
        });
    }
});

// Get specific review
router.get('/:id', async (req, res) => {
    try {
        const reviewId = req.params.id;

        const reviews = await database.query(
            `SELECT cr.*, u.full_name as reviewer_name,
                    t.train_name, t.train_number, t.source_station, t.destination_station,
                    b.booking_reference, b.travel_date
             FROM customer_reviews cr
             LEFT JOIN users u ON cr.user_id = u.id
             LEFT JOIN trains t ON cr.train_id = t.id
             LEFT JOIN bookings b ON cr.booking_id = b.id
             WHERE cr.id = ? AND cr.is_published = TRUE`,
            [reviewId]
        );

        if (reviews.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Review not found'
            });
        }

        res.json({
            success: true,
            data: reviews[0]
        });
    } catch (error) {
        console.error('Get review error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch review'
        });
    }
});

// Update review (user can update their own reviews)
router.put('/:id', auth.authenticate, async (req, res) => {
    try {
        const reviewId = req.params.id;
        const { 
            rating, 
            review_title, 
            review_text, 
            service_rating, 
            cleanliness_rating, 
            punctuality_rating 
        } = req.body;

        // Check if review belongs to user
        const reviews = await database.query(
            'SELECT id FROM customer_reviews WHERE id = ? AND user_id = ?',
            [reviewId, req.user.id]
        );

        if (reviews.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Review not found or you do not have permission to edit this review'
            });
        }

        // Build update query
        const updateFields = [];
        const updateParams = [];

        if (rating !== undefined) {
            if (rating < 1 || rating > 5) {
                return res.status(400).json({
                    success: false,
                    message: 'Rating must be between 1 and 5'
                });
            }
            updateFields.push('rating = ?');
            updateParams.push(rating);
        }

        if (review_title !== undefined) {
            updateFields.push('review_title = ?');
            updateParams.push(review_title);
        }

        if (review_text !== undefined) {
            updateFields.push('review_text = ?');
            updateParams.push(review_text);
        }

        if (service_rating !== undefined) {
            updateFields.push('service_rating = ?');
            updateParams.push(service_rating);
        }

        if (cleanliness_rating !== undefined) {
            updateFields.push('cleanliness_rating = ?');
            updateParams.push(cleanliness_rating);
        }

        if (punctuality_rating !== undefined) {
            updateFields.push('punctuality_rating = ?');
            updateParams.push(punctuality_rating);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }

        updateFields.push('updated_at = CURRENT_TIMESTAMP');
        updateParams.push(reviewId);

        await database.query(
            `UPDATE customer_reviews SET ${updateFields.join(', ')} WHERE id = ?`,
            updateParams
        );

        res.json({
            success: true,
            message: 'Review updated successfully'
        });
    } catch (error) {
        console.error('Update review error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update review'
        });
    }
});

// Verify review (Admin/Customer Service only)
router.put('/:id/verify', auth.authenticate, auth.authorize(['admin', 'customer_service']), async (req, res) => {
    try {
        const reviewId = req.params.id;
        const { is_verified } = req.body;

        await database.query(
            'UPDATE customer_reviews SET is_verified = ? WHERE id = ?',
            [is_verified, reviewId]
        );

        res.json({
            success: true,
            message: `Review ${is_verified ? 'verified' : 'unverified'} successfully`
        });
    } catch (error) {
        console.error('Verify review error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to verify review'
        });
    }
});

// Publish/Unpublish review (Admin/Customer Service only)
router.put('/:id/publish', auth.authenticate, auth.authorize(['admin', 'customer_service']), async (req, res) => {
    try {
        const reviewId = req.params.id;
        const { is_published } = req.body;

        await database.query(
            'UPDATE customer_reviews SET is_published = ? WHERE id = ?',
            [is_published, reviewId]
        );

        res.json({
            success: true,
            message: `Review ${is_published ? 'published' : 'unpublished'} successfully`
        });
    } catch (error) {
        console.error('Publish review error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to publish/unpublish review'
        });
    }
});

// Get review statistics
router.get('/stats/summary', async (req, res) => {
    try {
        const { train_id } = req.query;
        
        let whereClause = 'WHERE is_published = TRUE';
        const params = [];
        
        if (train_id) {
            whereClause += ' AND train_id = ?';
            params.push(train_id);
        }

        const stats = await database.query(`
            SELECT 
                COUNT(*) as total_reviews,
                AVG(rating) as avg_rating,
                AVG(service_rating) as avg_service_rating,
                AVG(cleanliness_rating) as avg_cleanliness_rating,
                AVG(punctuality_rating) as avg_punctuality_rating,
                SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as five_star_count,
                SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as four_star_count,
                SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as three_star_count,
                SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as two_star_count,
                SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as one_star_count
            FROM customer_reviews
            ${whereClause}
        `, params);

        res.json({
            success: true,
            data: stats[0]
        });
    } catch (error) {
        console.error('Get review stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch review statistics'
        });
    }
});

module.exports = router;