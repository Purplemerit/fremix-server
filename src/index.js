const dotenv = require('dotenv');

// Load environment variables FIRST before any other imports
dotenv.config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const passport = require('./config/passport');
const connectDB = require('./config/database');
const mongoose = require('mongoose');

// Initialize Express app
const app = express();

// Connect to MongoDB
connectDB();

// Helper function to get allowed origins
const getAllowedOrigins = () => {
  if (process.env.NODE_ENV === 'production') {
    // Support multiple origins in production (comma-separated)
    // Example: https://app.example.com,https://admin.example.com
    if (process.env.CLIENT_URL) {
      return process.env.CLIENT_URL.split(',').map(url => url.trim());
    }
    return [];
  }
  // Development mode - allow local development servers
  return [
    process.env.CLIENT_URL || 'http://localhost:8080',
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:5174'
  ];
};

// Middleware
app.use(helmet()); // Security headers
app.use(cors({
  origin: (origin, callback) => {
    const allowedOrigins = getAllowedOrigins();

    // Allow requests with no origin (like mobile apps, Postman, curl)
    if (!origin) {
      return callback(null, true);
    }

    if (allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-Requested-With'],
  exposedHeaders: ['Set-Cookie', 'Content-Type'],
  maxAge: 86400, // 24 hours
  preflightContinue: false,
  optionsSuccessStatus: 204
}));
app.use(morgan('dev')); // Logging
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
app.use(cookieParser()); // Parse cookies

// Initialize Passport
app.use(passport.initialize());

// Attach MongoDB database to request for sessions
app.use((req, res, next) => {
  req.db = mongoose.connection.db;
  next();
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
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/v1/health', require('./routes/health.routes'));
app.use('/api/user', require('./routes/user.routes'));
app.use('/api/users', require('./routes/user.routes'));

// Register component routes
app.use('/api/components', require('./routes/component.routes'));
app.use('/api/scraped-components', require('./routes/scraped-components.routes'));
app.use('/api/favourites', require('./routes/favourite.routes'));
app.use('/api/submissions', require('./routes/submission.routes'));

// Bug report routes
app.use('/api', require('./routes/bugReport.routes'));

// Feedback routes
app.use('/api/feedback', require('./routes/feedback.routes'));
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
