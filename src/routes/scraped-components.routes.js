// Routes for fetching scraped components from separate MongoDB database

const express = require('express');
const router = express.Router();
const { MongoClient } = require('mongodb');

// Scraped database configuration
const SCRAPED_MONGO_URI = "mongodb+srv://avinashfullstackdeveloper_db_user:neOAeULp9ri2732W@cluster0.to4advy.mongodb.net/?appName=Cluster0";
const SCRAPED_DB_NAME = "fremix-scraper";
const SCRAPED_COLLECTION_NAME = "components";

// Cache the database connection
let cachedClient = null;
let cachedDb = null;

async function connectToScrapedDatabase() {
  if (cachedDb) {
    return cachedDb;
  }

  const client = await MongoClient.connect(SCRAPED_MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  cachedClient = client;
  cachedDb = client.db(SCRAPED_DB_NAME);
  
  return cachedDb;
}

// GET all scraped components
router.get('/', async (req, res) => {
  try {
    const db = await connectToScrapedDatabase();
    const collection = db.collection(SCRAPED_COLLECTION_NAME);
    
    // Build query filter
    const filter = {};
    
    // Support filtering by type
    if (req.query.type) {
      filter.type = new RegExp(req.query.type, 'i');
    }

    const components = await collection
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(500) // Limit to prevent overload
      .toArray();

    // Normalize data format to match user-uploaded components
    const normalizedComponents = components.map(c => ({
      _id: c._id.toString(),
      title: c.title || 'Untitled',
      type: c.type,
      language: c.language || 'css',
      code: c.code,
      htmlCode: c.htmlCode,
      cssCode: c.cssCode,
      tailwindCode: c.tailwindCode || '',
      views: c.views || 0,
      likes: c.likes || 0,
      bookmarks: c.bookmarks || 0,
      likedBy: c.likedBy || [],
      comments: c.comments || [],
      createdBy: c.createdBy,
      creatorStatus: c.creatorStatus || 'modified',
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      badge: 'Free', // All scraped components are free
      isScraped: true // Flag to identify scraped components
    }));

    res.json(normalizedComponents);
  } catch (err) {
    console.error('Error fetching scraped components:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET single scraped component by ID
router.get('/:id', async (req, res) => {
  try {
    const db = await connectToScrapedDatabase();
    const collection = db.collection(SCRAPED_COLLECTION_NAME);
    const { ObjectId } = require('mongodb');
    
    let component;
    
    // Try as ObjectId first
    try {
      component = await collection.findOne({
        _id: new ObjectId(req.params.id)
      });
    } catch (err) {
      // If ObjectId fails, try as string
      component = await collection.findOne({
        _id: req.params.id
      });
    }

    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }

    // Normalize data format
    const normalized = {
      _id: component._id.toString(),
      title: component.title || 'Untitled',
      type: component.type,
      language: component.language || 'css',
      code: component.code,
      htmlCode: component.htmlCode,
      cssCode: component.cssCode,
      tailwindCode: component.tailwindCode || '',
      views: component.views || 0,
      likes: component.likes || 0,
      bookmarks: component.bookmarks || 0,
      likedBy: component.likedBy || [],
      comments: component.comments || [],
      createdBy: component.createdBy,
      creatorStatus: component.creatorStatus || 'modified',
      createdAt: component.createdAt,
      updatedAt: component.updatedAt,
      badge: 'Free',
      isScraped: true
    };

    res.json(normalized);
  } catch (err) {
    console.error('Error fetching scraped component:', err);
    res.status(500).json({ error: err.message });
  }
});

// Track view for scraped component (read-only, doesn't actually increment)
router.post('/:id/view', async (req, res) => {
  try {
    // Scraped components are read-only, so we just return success
    // without actually updating the database
    res.json({ success: true, views: 0 });
  } catch (err) {
    console.error('Error tracking scraped component view:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get likes for scraped component (read-only)
router.get('/:id/like', async (req, res) => {
  try {
    const db = await connectToScrapedDatabase();
    const collection = db.collection(SCRAPED_COLLECTION_NAME);
    const { ObjectId } = require('mongodb');
    
    let component;
    
    // Try as ObjectId first
    try {
      component = await collection.findOne({
        _id: new ObjectId(req.params.id)
      });
    } catch (err) {
      // If ObjectId fails, try as string
      component = await collection.findOne({
        _id: req.params.id
      });
    }

    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }

    res.json({
      count: component.likes || 0,
      users: [],
      likedByMe: false // Scraped components don't support user-specific likes
    });
  } catch (err) {
    console.error('Error fetching scraped component likes:', err);
    res.status(500).json({ error: err.message });
  }
});

// Get comments for scraped component (read-only)
router.get('/:id/comments', async (req, res) => {
  try {
    const db = await connectToScrapedDatabase();
    const collection = db.collection(SCRAPED_COLLECTION_NAME);
    const { ObjectId } = require('mongodb');
    
    let component;
    
    // Try as ObjectId first
    try {
      component = await collection.findOne({
        _id: new ObjectId(req.params.id)
      });
    } catch (err) {
      // If ObjectId fails, try as string
      component = await collection.findOne({
        _id: req.params.id
      });
    }

    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }

    res.json({
      comments: component.comments || []
    });
  } catch (err) {
    console.error('Error fetching scraped component comments:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;