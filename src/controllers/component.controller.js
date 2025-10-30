// server/src/controllers/component.controller.js

const Component = require('../models/Component.model');

// Helper function to find component in either database
async function findComponentInBothDatabases(componentId) {
  // Try main database first
  try {
    const component = await Component.findById(componentId);
    if (component) {
      return { component, isScraped: false };
    }
  } catch (err) {
    // Invalid ObjectId for main DB, continue to scraped DB
  }
  
  // Try scraped database
  try {
    const { MongoClient, ObjectId } = require('mongodb');
      const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
    const SCRAPED_DB_NAME = "fremix-scraper";
    const SCRAPED_COLLECTION_NAME = "components";
    
    const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
    const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
    const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
    
    const scrapedComponent = await scrapedCollection.findOne({ _id: new ObjectId(componentId) });
    scrapedClient.close();
    
    if (scrapedComponent) {
      return { component: scrapedComponent, isScraped: true, collection: scrapedCollection };
    }
  } catch (scrapedError) {
    console.error('Error checking scraped DB:', scrapedError);
  }
  
  return { component: null, isScraped: false };
}

// POST /api/components/:id/like
exports.likeComponent = async (req, res) => {
  try {
    console.log('[likeComponent] Incoming body:', req.body);
    console.log('[likeComponent] User:', req.user);
    const userId = req.user.id;
    
    const { component, isScraped } = await findComponentInBothDatabases(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    console.log('[likeComponent] Before:', { comments: component.comments, likedBy: component.likedBy });

    // Check if user already liked (compare string IDs)
    const alreadyLiked = component.likedBy.some(id => id && id.toString() === userId);
    if (!alreadyLiked) {
      component.likedBy.push(userId);
      
      if (isScraped) {
        // Update scraped database
        const { MongoClient, ObjectId } = require('mongodb');
          const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
        const SCRAPED_DB_NAME = "fremix-scraper";
        const SCRAPED_COLLECTION_NAME = "components";
        
        const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
        const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
        const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
        
        await scrapedCollection.updateOne(
          { _id: new ObjectId(req.params.id) },
          { $push: { likedBy: new ObjectId(userId) } }
        );
        scrapedClient.close();
      } else {
        await component.save();
      }
      console.log('[likeComponent] Saved component:', component);
    }

    console.log('[likeComponent] After:', { comments: component.comments, likedBy: component.likedBy });

    res.json({ success: true, likedBy: component.likedBy });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// DELETE /api/components/:id/like
exports.unlikeComponent = async (req, res) => {
  try {
    console.log('[unlikeComponent] Incoming body:', req.body);
    const userId = req.user.id;
    
    const { component, isScraped } = await findComponentInBothDatabases(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    console.log('[unlikeComponent] Before:', { comments: component.comments, likedBy: component.likedBy });

    component.likedBy = component.likedBy.filter(id => id && id.toString() !== userId);
    
    if (isScraped) {
      // Update scraped database
      const { MongoClient, ObjectId } = require('mongodb');
        const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      await scrapedCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $pull: { likedBy: new ObjectId(userId) } }
      );
      scrapedClient.close();
    } else {
      await component.save();
    }
    console.log('[unlikeComponent] Saved component:', component);

    console.log('[unlikeComponent] After:', { comments: component.comments, likedBy: component.likedBy });

    res.json({ success: true, likedBy: component.likedBy });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// GET /api/components/:id/likes
exports.getComponentLikes = async (req, res) => {
  try {
    const { component, isScraped } = await findComponentInBothDatabases(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    let likedByUsers = component.likedBy || [];
    
    // Check if current user has liked this component
    let likedByMe = false;
    if (req.user && req.user.id) {
      likedByMe = likedByUsers.some(id => id && id.toString() === req.user.id);
    }

    res.json({
      count: likedByUsers.length,
      users: likedByUsers,
      likedByMe: likedByMe
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// POST /api/components/:id/comments
exports.addComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { text } = req.body;
    if (!text || text.length > 2000) {
      return res.status(400).json({ error: 'Comment is required and must be less than 2000 characters.' });
    }
    
    const { component, isScraped } = await findComponentInBothDatabases(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    const newComment = { user: userId, text, timestamp: new Date() };
    component.comments.push(newComment);
    
    if (isScraped) {
      // Update scraped database
      const { MongoClient, ObjectId } = require('mongodb');
        const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      await scrapedCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $push: { comments: { ...newComment, user: new ObjectId(userId) } } }
      );
      scrapedClient.close();
    } else {
      await component.save();
      // Populate user data before returning
      await component.populate('comments.user', '_id name avatar');
      await component.populate('comments.replies.user', '_id name avatar');
    }

    res.json({ success: true, comments: component.comments });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// GET /api/components/:id/comments
exports.getComments = async (req, res) => {
  try {
    const { component, isScraped } = await findComponentInBothDatabases(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    // Populate user data for non-scraped components
    if (!isScraped) {
      await component.populate('comments.user', '_id name avatar');
      await component.populate('comments.replies.user', '_id name avatar');
    } else {
      // For scraped components, manually populate user data
      const { MongoClient, ObjectId } = require('mongodb');
      const User = require('../models/User.model');

      if (component.comments && component.comments.length > 0) {
        // Collect all user IDs
        const userIds = new Set();
        component.comments.forEach(comment => {
          if (comment.user) userIds.add(comment.user.toString());
          if (comment.replies) {
            comment.replies.forEach(reply => {
              if (reply.user) userIds.add(reply.user.toString());
            });
          }
        });

        // Fetch user data
        const users = await User.find({ _id: { $in: Array.from(userIds) } })
          .select('_id name avatar')
          .lean();

        const userMap = {};
        users.forEach(u => {
          userMap[u._id.toString()] = { _id: u._id, name: u.name, avatar: u.avatar };
        });

        // Populate comment users
        component.comments.forEach(comment => {
          if (comment.user) {
            const userId = comment.user.toString();
            comment.user = userMap[userId] || comment.user;
          }
          if (comment.replies) {
            comment.replies.forEach(reply => {
              if (reply.user) {
                const userId = reply.user.toString();
                reply.user = userMap[userId] || reply.user;
              }
            });
          }
        });
      }
    }

    res.json({ comments: component.comments || [] });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// POST /api/components/:id/comments/:commentId/reply
exports.addReply = async (req, res) => {
  try {
    const userId = req.user.id;
    const { text } = req.body;
    const { id, commentId } = req.params;

    if (!text || text.length > 2000) {
      return res.status(400).json({ error: 'Reply is required and must be less than 2000 characters.' });
    }

    const { component, isScraped } = await findComponentInBothDatabases(id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    // Find comment in array
    const commentIndex = component.comments.findIndex(c => c._id.toString() === commentId);
    if (commentIndex === -1) return res.status(404).json({ error: 'Comment not found' });

    const comment = component.comments[commentIndex];
    if (!comment.replies) {
      comment.replies = [];
    }

    const newReply = { user: userId, text, timestamp: new Date() };
    comment.replies.push(newReply);

    if (isScraped) {
      // Update scraped database
      const { MongoClient, ObjectId } = require('mongodb');
      const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      await scrapedCollection.updateOne(
        { _id: new ObjectId(id), "comments._id": new ObjectId(commentId) },
        { $push: { "comments.$.replies": { ...newReply, user: new ObjectId(userId) } } }
      );
      scrapedClient.close();
    } else {
      await component.save();
      // Populate user data before returning
      await component.populate('comments.user', '_id name avatar');
      await component.populate('comments.replies.user', '_id name avatar');
    }

    res.json({ success: true, comments: component.comments });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// DELETE /api/components/:id/comments/:commentId
exports.deleteComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id, commentId } = req.params;

    const { component, isScraped } = await findComponentInBothDatabases(id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    // Find comment in array
    const commentIndex = component.comments.findIndex(c => c._id.toString() === commentId);
    if (commentIndex === -1) return res.status(404).json({ error: 'Comment not found' });
    
    const comment = component.comments[commentIndex];

    // Check if the user is the comment author
    if (comment.user.toString() !== userId) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }

    // Remove the comment
    component.comments.splice(commentIndex, 1);

    if (isScraped) {
      // Update scraped database
      const { MongoClient, ObjectId } = require('mongodb');
      const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      await scrapedCollection.updateOne(
        { _id: new ObjectId(id) },
        { $pull: { comments: { _id: new ObjectId(commentId) } } }
      );
      scrapedClient.close();
    } else {
      await component.save();
      // Populate user data before returning
      await component.populate('comments.user', '_id name avatar');
      await component.populate('comments.replies.user', '_id name avatar');
    }

    res.json({ success: true, comments: component.comments });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// POST /api/components/:id/view
exports.trackView = async (req, res) => {
  try {
    console.log('[trackView] Attempting to track view for ID:', req.params.id);
    
    // Try main database first
    try {
      const component = await Component.findByIdAndUpdate(
        req.params.id,
        { $inc: { views: 1 } },
        { new: true, select: 'views' }
      );
      
      if (component) {
        console.log('[trackView] Updated in main DB, views:', component.views);
        return res.json({ success: true, views: component.views });
      }
    } catch (mainDbError) {
      console.log('[trackView] Not found in main DB, trying scraped DB...', mainDbError.message);
    }
    
    // Try scraped database
    try {
      const { MongoClient, ObjectId } = require('mongodb');
        const SCRAPED_MONGO_URI = process.env.SCRAPED_MONGO_URI;
      const SCRAPED_DB_NAME = "fremix-scraper";
      const SCRAPED_COLLECTION_NAME = "components";
      
      console.log('[trackView] Connecting to scraped DB...');
      const scrapedClient = await MongoClient.connect(SCRAPED_MONGO_URI);
      const scrapedDb = scrapedClient.db(SCRAPED_DB_NAME);
      const scrapedCollection = scrapedDb.collection(SCRAPED_COLLECTION_NAME);
      
      console.log('[trackView] Updating component in scraped DB with ID:', req.params.id);
      const result = await scrapedCollection.findOneAndUpdate(
        { _id: new ObjectId(req.params.id) },
        { $inc: { views: 1 } },
        { returnDocument: 'after' }
      );
      
      await scrapedClient.close();
      
      console.log('[trackView] Scraped DB result:', result);
      
      // Check if document was found and updated
      if (result) {
        const views = result.views || 1;
        console.log('[trackView] Updated in scraped DB, views:', views);
        return res.json({ success: true, views: views });
      }
    } catch (scrapedError) {
      console.error('[trackView] Error in scraped DB:', scrapedError);
    }
    
    console.log('[trackView] Component not found in either database');
    return res.status(404).json({ error: 'Component not found' });
  } catch (err) {
    console.error('[trackView] Unexpected error:', err);
    res.status(400).json({ error: err.message });
  }
};