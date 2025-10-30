// RESTful CRUD routes for Component model

const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const Component = require('../models/Component.model');
const componentController = require('../controllers/component.controller');
const { requireAuth, optionalAuth } = require('../middleware/auth.middleware');

// Create new component
router.post('/', upload.single('preview'), async (req, res) => {
  try {
    const { type, language, code, htmlCode, cssCode, react, tailwind } = req.body;
    
    // Validate: either legacy 'code' field OR at least one of the separate fields must be present
    if (!type || !language) {
      return res.status(400).json({ error: "Missing required fields: type and language" });
    }
    
    const hasSeparateFields = htmlCode || cssCode || react || tailwind;
    if (!code && !hasSeparateFields) {
      return res.status(400).json({ error: "Missing required fields: provide either 'code' or at least one of 'htmlCode', 'cssCode', 'react', 'tailwind'" });
    }
    
    // If preview file is uploaded, you can handle it here (e.g., save to disk/cloud)
    // For now, just store the buffer or originalname if present
    let preview = req.body.previewUrl || "";
    if (req.file) {
      preview = req.file.originalname; // Or save the file and store the path/URL
    }
    const mongoose = require('mongoose');
    
    // Build component data - support both legacy and new format
    const componentData = {
      type,
      language,
      preview,
      createdBy: req.user?._id || new mongoose.Types.ObjectId("000000000000000000000000"),
      comments: [],
      likedBy: []
    };
    
    // Add code field if present (legacy format)
    if (code) {
      componentData.code = code;
    }
    
    // Add separate fields if present (new format)
    if (htmlCode) componentData.htmlCode = htmlCode;
    if (cssCode) componentData.cssCode = cssCode;
    if (react) componentData.react = react;
    if (tailwind) componentData.tailwind = tailwind;
    
    const component = await Component.create(componentData);
    res.status(201).json(component);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Scraper user ID constant (from scraper/fetch_and_store_uiverse.py)
const SCRAPER_USER_ID = "68e9f1428367a52c9d8014ee";

// List all components (supports ?createdBy=userId, ?creatorStatus=status, and ?excludeScraped=true filters)
router.get('/', async (req, res) => {
  try {
    // Build query filter
    const filter = {};

    // Support filtering by createdBy userId
    if (req.query.createdBy) {
      filter.createdBy = req.query.createdBy;
    }

    // Support filtering by creatorStatus
    if (req.query.creatorStatus) {
      // Validate creatorStatus value
      const validStatuses = ['original', 'found', 'modified'];
      if (validStatuses.includes(req.query.creatorStatus)) {
        filter.creatorStatus = req.query.creatorStatus;
      }
    }

    // Support filtering by publishSection (component/community)
    let filterScrapedBySection = false;
    if (req.query.publishSection) {
      const validSections = ['component', 'community'];
      if (validSections.includes(req.query.publishSection)) {
        filter.publishSection = req.query.publishSection;
        // If filtering for 'component', also include scraped components
        if (req.query.publishSection === 'component') {
          filterScrapedBySection = true;
        }
      }
    }

    // Support excluding scraped components by scraper user ID
    if (req.query.excludeScraped === 'true') {
      filter.createdBy = { $ne: SCRAPER_USER_ID };
    }

    // Support filtering by component type
    // --- MIXED/PAGINATED LOGIC FOR "All" ---
    const filterTypeMap = {
      'Button': ['button', 'buttons'],
      'Toggle switch': ['toggle', 'toggle switch', 'toggleswitch', 'toggle-switches'],
      'Checkbox': ['checkbox', 'checkboxes'],
      'Card': ['card', 'cards'],
      'Loader': ['loader', 'loaders'],
      'Input': ['input', 'inputs'],
      'Form': ['form', 'forms'],
      'Pattern': ['pattern', 'patterns'],
      'Radio buttons': ['radio', 'radio buttons', 'radiobuttons', 'radio-buttons'],
      'Tooltips': ['tooltip', 'tooltips']
    };
    const allTypeKeys = Object.keys(filterTypeMap);

    let isAllTypes = !req.query.type || req.query.type === 'All';

    if (!isAllTypes && req.query.type) {
      const typeVariants = filterTypeMap[req.query.type];
      if (typeVariants) {
        // Use exact, case-insensitive match for each variant
        filter.type = { $in: typeVariants.map(v => new RegExp(`^${v}$`, 'i')) };
      }
    }

    // Pagination parameters
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 8;
    const skip = (page - 1) * limit;

    // Check if fields parameter is provided (for lightweight list view)
    const fields = req.query.fields;
    const selectFields = fields ? fields.split(',').join(' ') : '';

    let components, result;
    if (isAllTypes) {
      // For "All", fetch a balanced/interleaved set of types
      // Calculate how many per type (try to balance, but allow uneven if not enough)
      const perType = Math.ceil(limit / allTypeKeys.length);
      let allResults = [];
      for (const typeKey of allTypeKeys) {
        const typeVariants = filterTypeMap[typeKey];
        const typeFilter = { ...filter, type: { $in: typeVariants.map(v => new RegExp(`^${v}$`, 'i')) } };
        const comps = await Component.find(typeFilter)
          .populate('createdBy', 'name email avatar')
          .select(selectFields)
          .sort({ createdAt: -1 })
          .skip(0)
          .limit(perType * 2); // Fetch extra for interleaving
        allResults.push(comps);
      }
      // Interleave results
      let interleaved = [];
      let pointers = Array(allResults.length).fill(0);
      let added = 0;
      while (added < limit) {
        let anyAdded = false;
        for (let i = 0; i < allResults.length && added < limit; i++) {
          if (pointers[i] < allResults[i].length) {
            interleaved.push(allResults[i][pointers[i]]);
            pointers[i]++;
            added++;
            anyAdded = true;
          }
        }
        if (!anyAdded) break;
      }
      // Apply pagination (skip/limit)
      components = interleaved.slice(skip, skip + limit);
      result = components.map(c => ({
        ...c.toObject(),
        likeCount: c.likedBy ? c.likedBy.length : 0,
        commentCount: c.comments ? c.comments.length : 0
      }));
    } else {
      // Default: single query as before
      components = await Component.find(filter)
        .populate('createdBy', 'name email avatar')
        .select(selectFields)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit);

      result = components.map(c => ({
        ...c.toObject(),
        likeCount: c.likedBy ? c.likedBy.length : 0,
        commentCount: c.comments ? c.comments.length : 0
      }));
    }

    // If excludeScraped is true, return only main database results with pagination
    if (req.query.excludeScraped === 'true') {
      const total = await Component.countDocuments(filter);
      return res.json({
        components: result,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit
        }
      });
    }

    // Also fetch from scraped database
    try {
      const { MongoClient } = require('mongodb');
      const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";

      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);

      let scrapedFilter = { ...filter };
      // Remove publishSection filter for scraped, unless filtering for 'component'
      if (filterScrapedBySection) {
        // Only include scraped components for 'component' section
        delete scrapedFilter.publishSection;
      } else if (scrapedFilter.publishSection) {
        // If filtering for 'community', scraped components should not be included
        scrapedClient.close();
        const total = await Component.countDocuments(filter);
        return res.json({
          components: result,
          pagination: {
            currentPage: page,
            totalPages: Math.ceil(total / limit),
            totalItems: total,
            itemsPerPage: limit
          }
        });
      }

      // Get total count from both databases
      let mainTotal, scrapedTotal, totalItems;
      let scrapedComponents = [];

      if (isAllTypes) {
        // For "All", fetch enough items from each type to cover all pages, interleave globally, then paginate
        mainTotal = 0;
        scrapedTotal = 0;
        let allMainCounts = [];
        let allScrapedCounts = [];
        let allMainResults = [];
        let allScrapedResults = [];
        // Calculate how many items to fetch per type to cover all pages up to the requested page
        const totalNeeded = page * limit;
        const perType = Math.ceil(totalNeeded / allTypeKeys.length);

        for (const typeKey of allTypeKeys) {
          const typeVariants = filterTypeMap[typeKey];
          const typeFilter = { ...filter, type: { $in: typeVariants.map(v => new RegExp(`^${v}$`, 'i')) } };
          // Main DB
          const mainCount = await Component.countDocuments(typeFilter);
          allMainCounts.push(mainCount);
          mainTotal += mainCount;
          // Scraped DB
          const scrapedCount = await scrapedCollection.countDocuments({ ...scrapedFilter, type: typeFilter.type });
          allScrapedCounts.push(scrapedCount);
          scrapedTotal += scrapedCount;
          // Main results (fetch enough to cover all pages)
          const comps = await Component.find(typeFilter)
            .populate('createdBy', 'name email avatar')
            .select(selectFields)
            .sort({ createdAt: -1 })
            .limit(perType);
          allMainResults.push(comps);
          // Scraped results (fetch enough to cover all pages)
          const projection = {};
          if (fields) {
            fields.split(',').forEach(field => {
              projection[field] = 1;
            });
          }
          const scrapedComps = await scrapedCollection
            .find({ ...scrapedFilter, type: typeFilter.type }, fields ? { projection } : {})
            .sort({ createdAt: -1 })
            .limit(perType)
            .toArray();
          allScrapedResults.push(scrapedComps);
        }
        totalItems = mainTotal + scrapedTotal;

        // Interleave main and scraped results per type
        let interleaved = [];
        let pointers = Array(allTypeKeys.length * 2).fill(0); // [main0, scraped0, main1, scraped1, ...]
        let sources = [];
        for (let i = 0; i < allTypeKeys.length; i++) {
          sources.push(allMainResults[i]);
          sources.push(allScrapedResults[i]);
        }
        let added = 0;
        // Interleave up to totalNeeded
        while (added < totalNeeded) {
          let anyAdded = false;
          for (let i = 0; i < sources.length && added < totalNeeded; i++) {
            if (pointers[i] < sources[i].length) {
              interleaved.push(sources[i][pointers[i]]);
              pointers[i]++;
              added++;
              anyAdded = true;
            }
          }
          if (!anyAdded) break;
        }
        // Format scraped items
        interleaved = interleaved.map(c => {
          if (!c) return c;
          if (c._id && typeof c._id !== 'string') c._id = c._id.toString();
          if (c.createdBy && typeof c.createdBy === 'object' && c.createdBy._id) {
            // main DB
            return {
              ...c.toObject ? c.toObject() : c,
              likeCount: c.likedBy ? c.likedBy.length : 0,
              commentCount: c.comments ? c.comments.length : 0
            };
          } else {
            // scraped DB
            return {
              ...c,
              _id: c._id ? c._id.toString() : undefined,
              likeCount: c.likedBy ? c.likedBy.length : 0,
              commentCount: c.comments ? c.comments.length : 0,
              isScraped: true,
              publishSection: 'component'
            };
          }
        }).filter(Boolean);

        // Apply pagination
        const paged = interleaved.slice(skip, skip + limit);
        res.json({
          components: paged,
          pagination: {
            currentPage: page,
            totalPages: Math.ceil(totalItems / limit),
            totalItems: totalItems,
            itemsPerPage: limit
          }
        });
        scrapedClient.close();
        return;
      }

      // --- DEFAULT (not "All") ---
      mainTotal = await Component.countDocuments(filter);
      scrapedTotal = await scrapedCollection.countDocuments(scrapedFilter);
      totalItems = mainTotal + scrapedTotal;

      // Calculate how many items we need from scraped DB
      const itemsFromMain = result.length;
      const itemsNeededFromScraped = limit - itemsFromMain;
      const scrapedSkip = Math.max(0, skip - mainTotal);

      if (itemsNeededFromScraped > 0 && scrapedSkip < scrapedTotal) {
        // Build projection object if fields are specified
        const projection = {};
        if (fields) {
          fields.split(',').forEach(field => {
            projection[field] = 1;
          });
        }

        scrapedComponents = await scrapedCollection
          .find(scrapedFilter, fields ? { projection } : {})
          .sort({ createdAt: -1 })
          .skip(scrapedSkip)
          .limit(itemsNeededFromScraped)
          .toArray();

        // Format scraped components to match
        scrapedComponents = scrapedComponents.map(c => ({
          ...c,
          _id: c._id.toString(),
          likeCount: c.likedBy ? c.likedBy.length : 0,
          commentCount: c.comments ? c.comments.length : 0,
          isScraped: true,
          publishSection: 'component', // Virtual field for filtering
        }));
      }

      scrapedClient.close();

      // Merge both arrays
      const merged = [...result, ...scrapedComponents];
      res.json({
        components: merged,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalItems / limit),
          totalItems: totalItems,
          itemsPerPage: limit
        }
      });
    } catch (scrapedError) {
      console.error('Error fetching scraped components:', scrapedError);
      // If scraped fails, just return regular components with pagination
      const total = await Component.countDocuments(filter);
      res.json({
        components: result,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(total / limit),
          totalItems: total,
          itemsPerPage: limit
        }
      });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like a component
router.post('/:id/like', requireAuth, componentController.likeComponent);

// Unlike a component
router.delete('/:id/like', requireAuth, componentController.unlikeComponent);

// Get likes for a component (supports both /like and /likes for compatibility)
// Uses optionalAuth to provide likedByMe status when user is authenticated
router.get('/:id/like', optionalAuth, componentController.getComponentLikes);
router.get('/:id/likes', optionalAuth, componentController.getComponentLikes);

// Track component view (public endpoint)
router.post('/:id/view', componentController.trackView);

// Add a comment
router.post('/:id/comments', requireAuth, componentController.addComment);

// Get comments for a component
router.get('/:id/comments', componentController.getComments);

// Add a reply to a comment
router.post('/:id/comments/:commentId/reply', requireAuth, componentController.addReply);

// Delete a comment (and its replies)
router.delete('/:id/comments/:commentId', requireAuth, componentController.deleteComment);

// Get component by ID (must be after specific routes to avoid catching them)
router.get('/:id', async (req, res) => {
  try {
    // Try main database first
    let component = await Component.findById(req.params.id)
      .populate('createdBy', 'name email avatar');
    
    if (component) {
      return res.json(component);
    }
    
    // If not found in main DB, try scraped database
    try {
      const { MongoClient, ObjectId } = require('mongodb');
  const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      // Convert string ID to ObjectId for MongoDB query
      const scrapedComponent = await scrapedCollection.findOne({ _id: new ObjectId(req.params.id) });
      scrapedClient.close();
      
      if (scrapedComponent) {
        // Format to match main DB structure
        scrapedComponent._id = scrapedComponent._id.toString();
        scrapedComponent.isScraped = true;
        return res.json(scrapedComponent);
      }
    } catch (scrapedError) {
      console.error('Error fetching from scraped DB:', scrapedError);
    }
    
    // Not found in either database
    return res.status(404).json({ error: 'Component not found' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update component
router.put('/:id', async (req, res) => {
  try {
    // Prevent comments from being set to a non-array value
    if ('comments' in req.body && !Array.isArray(req.body.comments)) {
      delete req.body.comments;
    }
    const component = await Component.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!component) return res.status(404).json({ error: 'Component not found' });
    res.json(component);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete component
const { requireAdmin } = require('../middleware/auth.middleware');

router.delete(
  '/:id',
  requireAuth,
  requireAdmin,
  async (req, res) => {
    try {
      const component = await Component.findByIdAndDelete(req.params.id);
      if (!component) return res.status(404).json({ error: 'Component not found' });
      res.json({ message: 'Component deleted' });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  }
);

module.exports = router;