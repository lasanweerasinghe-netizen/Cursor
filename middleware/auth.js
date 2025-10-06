const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const auth = {
    // Generate JWT token
    generateToken: (user) => {
        return jwt.sign(
            { 
                id: user.id, 
                username: user.username, 
                role: user.role,
                email: user.email 
            },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN }
        );
    },

    // Verify JWT token
    verifyToken: (token) => {
        return jwt.verify(token, process.env.JWT_SECRET);
    },

    // Hash password
    hashPassword: async (password) => {
        return await bcrypt.hash(password, 12);
    },

    // Compare password
    comparePassword: async (password, hashedPassword) => {
        return await bcrypt.compare(password, hashedPassword);
    },

    // Middleware to authenticate requests
    authenticate: (req, res, next) => {
        try {
            const token = req.header('Authorization')?.replace('Bearer ', '');
            
            if (!token) {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Access denied. No token provided.' 
                });
            }

            const decoded = auth.verifyToken(token);
            req.user = decoded;
            next();
        } catch (error) {
            res.status(401).json({ 
                success: false, 
                message: 'Invalid token.' 
            });
        }
    },

    // Middleware to authorize specific roles
    authorize: (roles) => {
        return (req, res, next) => {
            if (!req.user) {
                return res.status(401).json({ 
                    success: false, 
                    message: 'Access denied. Please authenticate first.' 
                });
            }

            if (!roles.includes(req.user.role)) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'Access denied. Insufficient permissions.' 
                });
            }

            next();
        };
    }
};

module.exports = auth;