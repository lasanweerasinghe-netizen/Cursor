const express = require('express');
const router = express.Router();
const database = require('../config/database');
const auth = require('../middleware/auth');

// Get user's notifications
router.get('/', auth.authenticate, async (req, res) => {
    try {
        const { unread_only, type, page = 1, limit = 20 } = req.query;
        const offset = (page - 1) * limit;
        
        let whereClause = 'WHERE user_id = ?';
        const params = [req.user.id];
        
        if (unread_only === 'true') {
            whereClause += ' AND is_read = FALSE';
        }
        
        if (type) {
            whereClause += ' AND type = ?';
            params.push(type);
        }

        const notifications = await database.query(
            `SELECT * FROM notifications 
             ${whereClause}
             ORDER BY created_at DESC
             LIMIT ? OFFSET ?`,
            [...params, parseInt(limit), parseInt(offset)]
        );

        // Get total count
        const totalResult = await database.query(
            `SELECT COUNT(*) as total FROM notifications ${whereClause}`,
            params
        );

        // Get unread count
        const unreadResult = await database.query(
            'SELECT COUNT(*) as unread FROM notifications WHERE user_id = ? AND is_read = FALSE',
            [req.user.id]
        );

        const total = totalResult[0].total;
        const totalPages = Math.ceil(total / limit);

        res.json({
            success: true,
            data: {
                notifications,
                unreadCount: unreadResult[0].unread,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages
                }
            }
        });
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notifications'
        });
    }
});

// Mark notification as read
router.put('/:id/read', auth.authenticate, async (req, res) => {
    try {
        const notificationId = req.params.id;

        // Check if notification belongs to user
        const notifications = await database.query(
            'SELECT id FROM notifications WHERE id = ? AND user_id = ?',
            [notificationId, req.user.id]
        );

        if (notifications.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        // Mark as read
        await database.query(
            'UPDATE notifications SET is_read = TRUE WHERE id = ?',
            [notificationId]
        );

        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        console.error('Mark notification read error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark notification as read'
        });
    }
});

// Mark all notifications as read
router.put('/mark-all-read', auth.authenticate, async (req, res) => {
    try {
        await database.query(
            'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
            [req.user.id]
        );

        res.json({
            success: true,
            message: 'All notifications marked as read'
        });
    } catch (error) {
        console.error('Mark all notifications read error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to mark all notifications as read'
        });
    }
});

// Delete notification
router.delete('/:id', auth.authenticate, async (req, res) => {
    try {
        const notificationId = req.params.id;

        // Check if notification belongs to user
        const notifications = await database.query(
            'SELECT id FROM notifications WHERE id = ? AND user_id = ?',
            [notificationId, req.user.id]
        );

        if (notifications.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Notification not found'
            });
        }

        // Delete notification
        await database.query(
            'DELETE FROM notifications WHERE id = ?',
            [notificationId]
        );

        res.json({
            success: true,
            message: 'Notification deleted successfully'
        });
    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete notification'
        });
    }
});

// Create notification (for customer service to send to users)
router.post('/', auth.authenticate, auth.authorize(['customer_service', 'admin']), async (req, res) => {
    try {
        const { user_id, title, message, type, related_id } = req.body;

        if (!user_id || !title || !message || !type) {
            return res.status(400).json({
                success: false,
                message: 'User ID, title, message, and type are required'
            });
        }

        // Verify target user exists
        const users = await database.query(
            'SELECT id FROM users WHERE id = ?',
            [user_id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Target user not found'
            });
        }

        // Create notification
        const result = await database.query(
            `INSERT INTO notifications (user_id, title, message, type, related_id) 
             VALUES (?, ?, ?, ?, ?)`,
            [user_id, title, message, type, related_id || null]
        );

        res.status(201).json({
            success: true,
            message: 'Notification sent successfully',
            data: { id: result.insertId }
        });
    } catch (error) {
        console.error('Create notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send notification'
        });
    }
});

// Broadcast notification to all users of a specific role
router.post('/broadcast', auth.authenticate, auth.authorize(['admin']), async (req, res) => {
    try {
        const { role, title, message, type } = req.body;

        if (!title || !message || !type) {
            return res.status(400).json({
                success: false,
                message: 'Title, message, and type are required'
            });
        }

        // Get users to notify
        let whereClause = 'WHERE is_active = TRUE';
        const params = [];
        
        if (role) {
            whereClause += ' AND role = ?';
            params.push(role);
        }

        const users = await database.query(
            `SELECT id FROM users ${whereClause}`,
            params
        );

        // Create notifications for all users
        const notificationPromises = users.map(user => 
            database.query(
                `INSERT INTO notifications (user_id, title, message, type) 
                 VALUES (?, ?, ?, ?)`,
                [user.id, title, message, type]
            )
        );

        await Promise.all(notificationPromises);

        res.status(201).json({
            success: true,
            message: `Notification sent to ${users.length} users`
        });
    } catch (error) {
        console.error('Broadcast notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to broadcast notification'
        });
    }
});

// Get notification statistics (for admin dashboard)
router.get('/stats/summary', auth.authenticate, auth.authorize(['admin', 'customer_service']), async (req, res) => {
    try {
        const stats = await database.query(`
            SELECT 
                COUNT(*) as total_notifications,
                SUM(CASE WHEN is_read = FALSE THEN 1 ELSE 0 END) as unread_notifications,
                SUM(CASE WHEN type = 'concern_update' THEN 1 ELSE 0 END) as concern_notifications,
                SUM(CASE WHEN type = 'refund_update' THEN 1 ELSE 0 END) as refund_notifications,
                SUM(CASE WHEN type = 'train_update' THEN 1 ELSE 0 END) as train_notifications,
                SUM(CASE WHEN type = 'booking_update' THEN 1 ELSE 0 END) as booking_notifications,
                SUM(CASE WHEN type = 'general' THEN 1 ELSE 0 END) as general_notifications
            FROM notifications
            WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
        `);

        res.json({
            success: true,
            data: stats[0]
        });
    } catch (error) {
        console.error('Get notification stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch notification statistics'
        });
    }
});

module.exports = router;