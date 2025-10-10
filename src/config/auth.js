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
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:5000',
    trustedOrigins: [
      process.env.CLIENT_URL || 'http://localhost:3000',
      'http://localhost:8080',
      'http://localhost:3000'
    ],
  });
}

module.exports = { createAuth, initializeAuthDb };
