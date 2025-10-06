const path = require('path');
const express = require('express');
const morgan = require('morgan');
const cors = require('cors');
const methodOverride = require('method-override');
const cookieParser = require('cookie-parser');
require('dotenv').config();

// Initialize DB and run migrations/seed
const db = require('./db');

const { requireAuth, attachUserFromToken } = require('./middleware/auth');

const authRoutes = require('./routes/auth');
const bookingsRoutes = require('./routes/bookings');
const trainsRoutes = require('./routes/trains');
const concernsRoutes = require('./routes/concerns');
const refundsRoutes = require('./routes/refunds');
const reviewsRoutes = require('./routes/reviews');

const app = express();
app.use(morgan('dev'));
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(cookieParser());

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/public', express.static(path.join(__dirname, 'public')));

app.use(attachUserFromToken);

// UI routes
app.get('/', (req, res) => res.redirect('/login'));
app.get('/login', (req, res) => {
  res.render('login', { error: null });
});
app.post('/login', (req, res) => {
  const jwt = require('jsonwebtoken');
  const bcrypt = require('bcryptjs');
  const secret = process.env.JWT_SECRET || 'dev-secret';
  const { email, password } = req.body;
  const user = db.prepare('SELECT id, name, email, password_hash, role FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).render('login', { error: 'Invalid email or password' });
  }
  const token = jwt.sign({ userId: user.id, role: user.role }, secret, { expiresIn: '8h' });
  res.cookie('token', token, { httpOnly: true });
  return res.redirect('/dashboard');
});
app.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.redirect('/login');
});
app.get('/dashboard', requireAuth, (req, res) => {
  if (req.user.role === 'CSE') {
    return res.render('dashboard-cse', { user: req.user });
  }
  return res.render('dashboard-passenger', { user: req.user });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingsRoutes);
app.use('/api/trains', trainsRoutes);
app.use('/api/concerns', concernsRoutes);
app.use('/api/refunds', refundsRoutes);
app.use('/api/reviews', reviewsRoutes);

app.get('/health', (req, res) => res.json({ ok: true }));

if (require.main === module) {
  const desiredPort = Number(process.env.PORT) || 3000;
  const listen = (port) => {
    const server = app.listen(port, () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      console.log(`Server running on http://localhost:${actualPort}`);
    });
    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE' && port !== 0) {
        console.warn(`Port ${port} in use; retrying on a random port...`);
        listen(0);
      } else {
        throw err;
      }
    });
  };
  listen(desiredPort);
}

module.exports = app;
