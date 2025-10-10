const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const connectDB = require('./config/database');
const { toNodeHandler } = require('better-auth/node');

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Initialize Better Auth after environment variables are loaded
const { createAuth, initializeAuthDb } = require('./config/auth');
let auth;
let authDb;

// Initialize Better Auth asynchronously
(async () => {
  try {
    authDb = await initializeAuthDb();
    auth = await createAuth();
    // Store auth instance and db in app for use in middleware
    app.set('auth', auth);
    app.set('authDb', authDb);
    console.log('Better Auth initialized successfully');
  } catch (err) {
    console.error('Failed to initialize Better Auth:', err);
    process.exit(1);
  }
})();

// Middleware
app.use(helmet()); // Security headers
app.use(cors({
  origin: [
    process.env.CLIENT_URL || 'http://localhost:3000',
    'http://localhost:8080',
    'http://localhost:3000'
  ],
  credentials: true
}));
app.use(morgan('dev')); // Logging
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Better Auth Routes - Mount auth handler for all /api/auth routes
app.use('/api/auth', (req, res, next) => {
  if (!auth) {
    return res.status(503).json({ error: 'Authentication service is initializing' });
  }
  return toNodeHandler(auth)(req, res, next);
});

// Routes
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to Fremix API',
    status: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/v1/health', require('./routes/health.routes'));
app.use('/api/user', require('./routes/user.routes'));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT} in ${process.env.NODE_ENV} mode`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err);
  process.exit(1);
});
