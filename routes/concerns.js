const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Helper function to generate concern ID
const generateConcernId = () => {
    const prefix = 'CC';
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `${prefix}${timestamp}${random}`;
};

// Create new concern
router.post('/', auth.authenticate, async (req, res) => {
    try {
        const { 
            booking_id, 
            concern_type, 
            subject, 
            description, 
            priority = 'medium' 
        } = req.body;

        // Validate required fields
        if (!concern_type || !subject || !description) {
            return res.status(400).json({
                success: false,
                message: 'Concern type, subject, and description are required'
            });
        }

        // Generate concern ID
        const concernId = generateConcernId();

        // Create concern
        const result = await database.query(
            `INSERT INTO customer_concerns 
             (concern_id, user_id, booking_id, concern_type, subject, description, priority) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [concernId, req.user.id, booking_id || null, concern_type, subject, description, priority]
        );

        // Add initial message
        await database.query(
            `INSERT INTO concern_messages (concern_id, sender_id, message, message_type) 
             VALUES (?, ?, ?, 'customer')`,
            [result.insertId, req.user.id, description]
        );

        // Get the created concern with user details
        const concern = await database.query(
            `SELECT cc.*, u.full_name as customer_name, u.email as customer_email,
                    b.booking_reference, b.passenger_name
             FROM customer_concerns cc
             LEFT JOIN users u ON cc.user_id = u.id
             LEFT JOIN bookings b ON cc.booking_id = b.id
             WHERE cc.id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Concern submitted successfully',
            data: concern[0]
        });
    } catch (error) {
        console.error('Create concern error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to submit concern'
        });
    }
});

// Get concerns (different views for different roles)
router.get('/', auth.authenticate, async (req, res) => {
    try {
        const { status, concern_type, priority, page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereClause = '';
        const params = [];
        
        // Role-based filtering
        if (req.user.role === 'passenger') {
            whereClause = 'WHERE cc.user_id = ?';
            params.push(req.user.id);
        } else if (req.user.role === 'customer_service') {
            whereClause = 'WHERE (cc.assigned_to = ? OR cc.assigned_to IS NULL)';
            params.push(req.user.id);
        }
        
        // Additional filters
        if (status) {
            whereClause += whereClause ? ' AND cc.status = ?' : 'WHERE cc.status = ?';
            params.push(status);
        }
        
        if (concern_type) {
            whereClause += whereClause ? ' AND cc.concern_type = ?' : 'WHERE cc.concern_type = ?';
            params.push(concern_type);
        }
        
        if (priority) {
            whereClause += whereClause ? ' AND cc.priority = ?' : 'WHERE cc.priority = ?';
            params.push(priority);
        }

        // Get concerns
        const concerns = await database.query(
            `SELECT cc.*, u.full_name as customer_name, u.email as customer_email,
                    cs.full_name as assigned_to_name,
                    b.booking_reference, b.passenger_name
             FROM customer_concerns cc
             LEFT JOIN users u ON cc.user_id = u.id
             LEFT JOIN users cs ON cc.assigned_to = cs.id
             LEFT JOIN bookings b ON cc.booking_id = b.id
             ${whereClause}
             ORDER BY cc.created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const totalResult = await database.query(
            `SELECT COUNT(*) as total FROM customer_concerns cc ${whereClause}`,
            params
        );

        const total = totalResult[0].total;
        const totalPages = Math.ceil(total / limit);

        res.json({
            success: true,
            data: {
                concerns,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages
                }
            }
        });
    } catch (error) {
        console.error('Get concerns error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch concerns'
        });
    }
});

// Get specific concern
router.get('/:id', auth.authenticate, async (req, res) => {
    try {
        const concernId = req.params.id;
        
        // Build query based on user role
        let whereClause = 'WHERE cc.id = ?';
        const params = [concernId];
        
        if (req.user.role === 'passenger') {
            whereClause += ' AND cc.user_id = ?';
            params.push(req.user.id);
        }

        // Get concern details
        const concerns = await database.query(
            `SELECT cc.*, u.full_name as customer_name, u.email as customer_email, u.phone as customer_phone,
                    cs.full_name as assigned_to_name,
                    b.booking_reference, b.passenger_name, b.total_amount, b.travel_date,
                    t.train_number, t.train_name, t.source_station, t.destination_station
             FROM customer_concerns cc
             LEFT JOIN users u ON cc.user_id = u.id
             LEFT JOIN users cs ON cc.assigned_to = cs.id
             LEFT JOIN bookings b ON cc.booking_id = b.id
             LEFT JOIN trains t ON b.train_id = t.id
             ${whereClause}`,
            params
        );

        if (concerns.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Concern not found'
            });
        }

        // Get concern messages
        const messages = await database.query(
            `SELECT cm.*, u.full_name as sender_name, u.role as sender_role
             FROM concern_messages cm
             LEFT JOIN users u ON cm.sender_id = u.id
             WHERE cm.concern_id = ?
             ORDER BY cm.created_at ASC`,
            [concernId]
        );

        res.json({
            success: true,
            data: {
                concern: concerns[0],
                messages
            }
        });
    } catch (error) {
        console.error('Get concern error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch concern'
        });
    }
});

// Add message to concern
router.post('/:id/messages', auth.authenticate, async (req, res) => {
    try {
        const concernId = req.params.id;
        const { message, is_internal = false } = req.body;

        if (!message) {
            return res.status(400).json({
                success: false,
                message: 'Message content is required'
            });
        }

        // Check if user can access this concern
        let whereClause = 'WHERE id = ?';
        const checkParams = [concernId];
        
        if (req.user.role === 'passenger') {
            whereClause += ' AND user_id = ?';
            checkParams.push(req.user.id);
        }

        const concern = await database.query(
            `SELECT id FROM customer_concerns ${whereClause}`,
            checkParams
        );

        if (concern.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Concern not found'
            });
        }

        // Determine message type
        const messageType = req.user.role === 'passenger' ? 'customer' : 'support';

        // Add message
        const result = await database.query(
            `INSERT INTO concern_messages (concern_id, sender_id, message, message_type, is_internal) 
             VALUES (?, ?, ?, ?, ?)`,
            [concernId, req.user.id, message, messageType, is_internal]
        );

        // Update concern status if it's a support response
        if (req.user.role !== 'passenger') {
            await database.query(
                `UPDATE customer_concerns 
                 SET status = 'in_progress', assigned_to = ?, updated_at = CURRENT_TIMESTAMP 
                 WHERE id = ?`,
                [req.user.id, concernId]
            );
        }

        // Get the added message with sender details
        const newMessage = await database.query(
            `SELECT cm.*, u.full_name as sender_name, u.role as sender_role
             FROM concern_messages cm
             LEFT JOIN users u ON cm.sender_id = u.id
             WHERE cm.id = ?`,
            [result.insertId]
        );

        res.status(201).json({
            success: true,
            message: 'Message added successfully',
            data: newMessage[0]
        });
    } catch (error) {
        console.error('Add message error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to add message'
        });
    }
});

// Update concern status (Customer Service only)
router.put('/:id/status', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const concernId = req.params.id;
        const { status, resolution } = req.body;

        const validStatuses = ['open', 'in_progress', 'resolved', 'closed', 'escalated'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status'
            });
        }

        // Update concern
        const updateFields = ['status = ?', 'assigned_to = ?', 'updated_at = CURRENT_TIMESTAMP'];
        const updateParams = [status, req.user.id];

        if (status === 'resolved' && resolution) {
            updateFields.push('resolution = ?', 'resolved_at = CURRENT_TIMESTAMP');
            updateParams.push(resolution);
        }

        updateParams.push(concernId);

        await database.query(
            `UPDATE customer_concerns SET ${updateFields.join(', ')} WHERE id = ?`,
            updateParams
        );

        // Add system message
        const statusMessage = resolution 
            ? `Status updated to ${status}. Resolution: ${resolution}`
            : `Status updated to ${status}`;

        await database.query(
            `INSERT INTO concern_messages (concern_id, sender_id, message, message_type) 
             VALUES (?, ?, ?, 'system')`,
            [concernId, req.user.id, statusMessage]
        );

        res.json({
            success: true,
            message: 'Concern status updated successfully'
        });
    } catch (error) {
        console.error('Update status error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update concern status'
        });
    }
});

// Assign concern to customer service executive
router.put('/:id/assign', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const concernId = req.params.id;
        const { assigned_to } = req.body;

        // Verify the assigned user exists and is customer service
        const assignee = await database.query(
            'SELECT id, full_name FROM users WHERE id = ? AND role IN ("customer_service", "admin")',
            [assigned_to]
        );

        if (assignee.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid assignee'
            });
        }

        // Update concern
        await database.query(
            'UPDATE customer_concerns SET assigned_to = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [assigned_to, concernId]
        );

        // Add system message
        await database.query(
            `INSERT INTO concern_messages (concern_id, sender_id, message, message_type) 
             VALUES (?, ?, ?, 'system')`,
            [concernId, req.user.id, `Concern assigned to ${assignee[0].full_name}`]
        );

        res.json({
            success: true,
            message: 'Concern assigned successfully'
        });
    } catch (error) {
        console.error('Assign concern error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to assign concern'
        });
    }
});

// Get concern statistics (for dashboard)
router.get('/stats/summary', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        // Get basic stats
        const stats = await database.query(`
            SELECT 
                COUNT(*) as total_concerns,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open_concerns,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress_concerns,
                SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved_concerns,
                SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed_concerns,
                SUM(CASE WHEN priority = 'urgent' THEN 1 ELSE 0 END) as urgent_concerns,
                SUM(CASE WHEN priority = 'high' THEN 1 ELSE 0 END) as high_priority_concerns
            FROM customer_concerns
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);

        // Get concerns by type
        const concernsByType = await database.query(`
            SELECT concern_type, COUNT(*) as count
            FROM customer_concerns
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
            GROUP BY concern_type
        `);

        // Get average resolution time
        const resolutionTime = await database.query(`
            SELECT AVG(TIMESTAMPDIFF(HOUR, created_at, resolved_at)) as avg_resolution_hours
            FROM customer_concerns
            WHERE status = 'resolved' AND resolved_at IS NOT NULL
            AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);

        res.json({
            success: true,
            data: {
                overview: stats[0],
                concernsByType,
                avgResolutionHours: resolutionTime[0].avg_resolution_hours || 0
            }
        });
    } catch (error) {
        console.error('Get stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch statistics'
        });
    }
});

module.exports = router;