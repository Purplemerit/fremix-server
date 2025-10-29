// [`server/src/routes/favourite.routes.js`](server/src/routes/favourite.routes.js:1)
const express = require('express');
const router = express.Router();
const Favourite = require('../models/Favourite.model');
const { requireAuth } = require('../middleware/auth.middleware');

// POST /api/favourites - Add favourite
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { component } = req.body;
    if (!component) {
      return res.status(400).json({ error: 'Component ID required' });
    }

    const mongoose = require('mongoose');
    const Component = require('../models/Component.model');
    let componentId = component;

    // Try to find the component in the main collection
    let found = await Component.findById(componentId);

    if (found) {
      // User-uploaded or already imported component: store as reference
      const favourite = await Favourite.create({
        user: req.user.id,
        component: found._id,
      });
      return res.status(201).json(favourite);
    }

    // Try to fetch from scraped DB and store as embedded/anonymous favourite
    try {
      const { MongoClient, ObjectId } = require('mongodb');
      const SCRAPED_MONGO_URI = "mongodb+srv://avinashfullstackdeveloper_db_user:neOAeULp9ri2732W@cluster0.to4advy.mongodb.net/?appName=Cluster0";
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";

      console.log('[FAVOURITE] Connecting to scraped DB:', {
        SCRAPED_MONGO_URI,
        SCRAPED_DB_NAME,
        SCRAPED_COLLECTION_NAME,
        componentId,
      });

      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);

      let scrapedComponent = null;
      try {
        scrapedComponent = await scrapedCollection.findOne({ _id: new ObjectId(componentId) });
      } catch (err) {
        console.error('[FAVOURITE] Error converting componentId to ObjectId or querying:', err);
      }

      console.log('[FAVOURITE] Scraped component result:', scrapedComponent);
      await scrapedClient.close();

      if (scrapedComponent) {
        // Remove any sensitive or unnecessary fields
        const { _id, ...scrapedData } = scrapedComponent;
        // Mark as anonymous
        scrapedData.anonymous = true;

        // Prevent duplicate anonymous favourites for same user and scraped id
        const existing = await Favourite.findOne({
          user: req.user.id,
          'scrapedComponent._id': componentId,
        });
        if (existing) {
          return res.status(409).json({ error: 'Already favourited' });
        }

        // Only set scrapedComponent, do NOT set component field at all
        const favourite = await Favourite.create({
          user: req.user.id,
          scrapedComponent: { ...scrapedData, _id: componentId },
        });
        return res.status(201).json(favourite);
      } else {
        return res.status(404).json({ error: 'Component not found in any database' });
      }
    } catch (e) {
      console.error('[FAVOURITE] Error in scraped DB lookup:', e);
      return res.status(404).json({ error: 'Component not found in any database' });
    }
  } catch (err) {
    // Duplicate error for referenced components
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Already favourited' });
    }
    next(err);
  }
});

// DELETE /api/favourites/:id - Remove favourite (supports both user-uploaded and scraped)
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    // Try to delete by component (user-uploaded)
    let fav = await Favourite.findOneAndDelete({ user: req.user.id, component: id });
    if (!fav) {
      // Try to delete by scrapedComponent._id (scraped)
      fav = await Favourite.findOneAndDelete({ user: req.user.id, 'scrapedComponent._id': id });
    }
    if (!fav) {
      return res.status(404).json({ error: 'Favourite not found' });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/favourites - List user's favourites
router.get('/', requireAuth, async (req, res, next) => {
  try {
    // Populate only if component ref exists
    const favourites = await Favourite.find({ user: req.user.id })
      .populate({
        path: 'component',
        populate: {
          path: 'createdBy',
          select: 'name username profilePicture avatar'
        }
      })
      .sort({ createdAt: -1 })
      .lean();

    // Mark anonymous favourites for frontend
    const result = favourites.map(fav => {
      if (fav.scrapedComponent) {
        return {
          ...fav,
          isAnonymous: true,
          scrapedComponent: {
            ...fav.scrapedComponent,
            anonymous: true,
          },
        };
      }
      return { ...fav, isAnonymous: false };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/favourites/:componentId - Remove favourite
router.delete('/:componentId', requireAuth, async (req, res, next) => {
  try {
    const { componentId } = req.params;
    const result = await Favourite.findOneAndDelete({
      user: req.user.id,
      component: componentId,
    });
    if (!result) {
      return res.status(404).json({ error: 'Favourite not found' });
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;