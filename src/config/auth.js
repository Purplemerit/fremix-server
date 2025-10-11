const { betterAuth } = require('better-auth');
const { mongodbAdapter } = require('better-auth/adapters/mongodb');
const { MongoClient } = require('mongodb');

// MongoDB client setup for Better Auth
let mongoClient;
let authDb;

// Initialize MongoDB client
async function initializeAuthDb() {
  if (!authDb) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not defined');
    }

    mongoClient = new MongoClient(process.env.MONGODB_URI);
    await mongoClient.connect();
    const dbName = process.env.MONGODB_DB_NAME || 'fremix_db';
    authDb = mongoClient.db(dbName);
    console.log('Better Auth MongoDB connection established');
  }
  return authDb;
}

// Function to create Better Auth instance
async function createAuth() {
  if (!process.env.BETTER_AUTH_SECRET) {
    throw new Error('BETTER_AUTH_SECRET environment variable is not defined');
  }

  // Initialize database first
  const db = await initializeAuthDb();

  const isProduction = process.env.NODE_ENV === 'production';
  const baseURL = process.env.BETTER_AUTH_URL || 'http://localhost:5000';

  return betterAuth({
    database: mongodbAdapter(db),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false, // Set to true in production with email service
    },
    user: {
      additionalFields: {
        username: {
          type: 'string',
          required: false,
        },
      },
    },
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: baseURL,
    trustedOrigins: [
      process.env.CLIENT_URL || 'http://localhost:3000',
      'http://localhost:8080',
      'http://localhost:3000'
    ],
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60, // 5 minutes cache
      },
    },
    advanced: {
      cookieOptions: {
        sameSite: isProduction ? 'none' : 'lax',
        secure: isProduction, // Only use secure cookies in production (HTTPS)
        httpOnly: true,
        path: '/',
      },
    },
  });
}

module.exports = { createAuth, initializeAuthDb };
