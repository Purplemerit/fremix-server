// server/src/controllers/component.controller.js

const Component = require('../models/Component.model');

// POST /api/components/:id/like
exports.likeComponent = async (req, res) => {
  try {
    console.log('[likeComponent] Incoming body:', req.body);
    console.log('[likeComponent] User:', req.user);
    const userId = req.user.id; // Changed from req.user._id to req.user.id
    const component = await Component.findById(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    console.log('[likeComponent] Before:', { comments: component.comments, likedBy: component.likedBy });

    // Check if user already liked (compare string IDs)
    const alreadyLiked = component.likedBy.some(id => id && id.toString() === userId);
    if (!alreadyLiked) {
        component.likedBy.push(userId);
        await component.save();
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
    const userId = req.user.id; // Changed from req.user._id to req.user.id
    const component = await Component.findById(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    console.log('[unlikeComponent] Before:', { comments: component.comments, likedBy: component.likedBy });

    component.likedBy = component.likedBy.filter(id => id && id.toString() !== userId);
    await component.save();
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
    const component = await Component.findById(req.params.id).populate('likedBy', '_id name');
    if (!component) return res.status(404).json({ error: 'Component not found' });

    // Check if current user has liked this component
    let likedByMe = false;
    if (req.user && req.user.id) {
      likedByMe = component.likedBy.some(user => user._id.toString() === req.user.id);
    }

    res.json({
      count: component.likedBy.length,
      users: component.likedBy,
      likedByMe: likedByMe
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// POST /api/components/:id/comments
exports.addComment = async (req, res) => {
  try {
    const userId = req.user.id; // Changed from req.user._id to req.user.id
    const { text } = req.body;
    if (!text || text.length > 2000) {
      return res.status(400).json({ error: 'Comment is required and must be less than 2000 characters.' });
    }
    const component = await Component.findById(req.params.id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    component.comments.push({ user: userId, text, timestamp: new Date() });
    await component.save();

    // Populate user data before returning
    await component.populate('comments.user', '_id name avatar');
    await component.populate('comments.replies.user', '_id name avatar');

    res.json({ success: true, comments: component.comments });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// GET /api/components/:id/comments
exports.getComments = async (req, res) => {
  try {
    const component = await Component.findById(req.params.id)
      .populate('comments.user', '_id name avatar')
      .populate('comments.replies.user', '_id name avatar');
    if (!component) return res.status(404).json({ error: 'Component not found' });

    res.json({ comments: component.comments });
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

    const component = await Component.findById(id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    const comment = component.comments.id(commentId);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    if (!comment.replies) {
      comment.replies = [];
    }

    comment.replies.push({ user: userId, text, timestamp: new Date() });
    await component.save();

    // Populate user data before returning
    await component.populate('comments.user', '_id name avatar');
    await component.populate('comments.replies.user', '_id name avatar');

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

    const component = await Component.findById(id);
    if (!component) return res.status(404).json({ error: 'Component not found' });

    const comment = component.comments.id(commentId);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });

    // Check if the user is the comment author
    if (comment.user.toString() !== userId) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }

    // Remove the comment (this also removes all replies automatically)
    comment.deleteOne();
    await component.save();

    // Populate user data before returning
    await component.populate('comments.user', '_id name avatar');
    await component.populate('comments.replies.user', '_id name avatar');

    res.json({ success: true, comments: component.comments });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

// POST /api/components/:id/view
exports.trackView = async (req, res) => {
  try {
    const component = await Component.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true, select: 'views' }
    );
    
    if (!component) {
      return res.status(404).json({ error: 'Component not found' });
    }
    
    res.json({ success: true, views: component.views });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};