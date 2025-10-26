const { ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const User = require('../models/User.model');

/**
 * Update user username (or name)
 * @route PATCH /api/user/username
 * @access Private
 */
const updateUsername = async (req, res) => {
  try {
    const { username } = req.body;
    const userId = req.user.id;

    if (!username || username.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Username is required'
      });
    }

    // Validate username format (alphanumeric, underscore, hyphen, space, 3-50 chars)
    const usernameRegex = /^[a-zA-Z0-9_\s-]{3,50}$/;
    if (!usernameRegex.test(username)) {
      return res.status(400).json({
        success: false,
        message: 'Username must be 3-50 characters and contain only letters, numbers, spaces, underscores, or hyphens'
      });
    }

    // Get user
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Update name (we're using the name field for display names)
    user.name = username;
    await user.save();

    res.json({
      success: true,
      message: 'Username updated successfully',
      data: { username }
    });
  } catch (error) {
    console.error('Update username error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update username',
      error: error.message
    });
  }
};

/**
 * Update user password
 * @route PATCH /api/user/password
 * @access Private
 */
const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required'
      });
    }

    // Validate new password strength
    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long'
      });
    }

    // Get user with password field
    const user = await User.findById(req.user.id).select('+password');

    if (!user || !user.password) {
      return res.status(400).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const newHashedPassword = await bcrypt.hash(newPassword, salt);

    // Update password
    user.password = newHashedPassword;
    await user.save();

    // Invalidate all sessions for this user for security
    await req.db.collection('sessions').deleteMany({
      userId: new ObjectId(req.user.id)
    });

    res.json({
      success: true,
      message: 'Password updated successfully. Please sign in again with your new password.'
    });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update password',
      error: error.message
    });
  }
};

/**
 * Delete user account and all related data
 * @route DELETE /api/users/:id
 * @access Private
 */
const Favourite = require('../models/Favourite.model');
const Component = require('../models/Component.model');

const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // Only allow user to delete their own account or admin
    if (req.user.id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this account'
      });
    }

    // Remove all favourites for this user
    await Favourite.deleteMany({ user: userId });

    // Remove all components created by this user
    await Component.deleteMany({ createdBy: userId });

    // Remove user from database
    const user = await User.findByIdAndDelete(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Remove all sessions for this user
    await req.db.collection('sessions').deleteMany({ userId: userId });

    res.json({
      success: true,
      message: 'Account and all related data deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete account',
      error: error.message
    });
  }
};

/**
 * Get all users (admin only)
 * @route GET /api/users
 * @access Admin
 */
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find({}, '-password').lean();
    res.json({
      success: true,
      users
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
      error: error.message
    });
  }
};

/**
 * Update user profile fields: location, socialMedia, website, bio
 * @route PATCH /api/user/profile
 * @access Private
 */
const updateProfileFields = async (req, res) => {
  try {
    const userId = req.user.id;
    const { location, socialMedia, website, bio } = req.body;

    // Only update provided fields
    const update = {};
    if (typeof location === 'string') update.location = location;
    if (typeof socialMedia === 'string') update.socialMedia = socialMedia;
    if (typeof website === 'string') update.website = website;
    if (typeof bio === 'string') update.bio = bio;

    if (Object.keys(update).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid profile fields provided for update'
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: update },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: {
        location: user.location,
        socialMedia: user.socialMedia,
        website: user.website,
        bio: user.bio
      }
    });
  } catch (error) {
    console.error('Update profile fields error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile fields',
      error: error.message
    });
  }
};

/**
 * Get current authenticated user's profile
 * @route GET /api/user/profile
 * @access Private
 */
const getCurrentUserProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user profile',
      error: error.message
    });
  }
};

/**
 * Get user public profile by ID
 * @route GET /api/users/:userId
 * @access Public
 */
const getUserById = async (req, res) => {
  try {
    const userId = req.params.id;
    
    // Find user and exclude sensitive fields
    const user = await User.findById(userId).select('-password -email');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Return only public profile information
    res.json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        avatar: user.avatar,
        bio: user.bio,
        location: user.location,
        website: user.website,
        socialMedia: user.socialMedia,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user profile',
      error: error.message
    });
  }
};

/**
 * Get user statistics (posts, favorites, views)
 * @route GET /api/user/stats
 * @access Private
 */
const getUserStats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // DEBUG: Log user ID and its type
    console.log('[DEBUG getUserStats] User ID:', userId, 'Type:', typeof userId);

    // Count total posts created by user
    const totalPosts = await Component.countDocuments({ createdBy: userId });
    console.log('[DEBUG getUserStats] Total posts found:', totalPosts);

    // Get all components created by user to calculate favorites and views
    const userComponents = await Component.find({ createdBy: userId }).select('_id views');
    console.log('[DEBUG getUserStats] User components found:', userComponents.length);
    console.log('[DEBUG getUserStats] Components data:', JSON.stringify(userComponents, null, 2));

    // Calculate total views across all user's components
    const totalViews = userComponents.reduce((sum, component) => {
      const views = component.views || 0;
      console.log(`[DEBUG getUserStats] Component ${component._id}: views=${views}, sum=${sum + views}`);
      return sum + views;
    }, 0);
    console.log('[DEBUG getUserStats] Final totalViews:', totalViews);

    // Count total favorites received on user's posts
    let totalFavorites = 0;
    if (userComponents.length > 0) {
      const componentIds = userComponents.map(comp => comp._id);
      totalFavorites = await Favourite.countDocuments({
        component: { $in: componentIds }
      });
    }

    // DEBUG: Log final response
    console.log('[DEBUG getUserStats] Response:', {
      totalPosts,
      totalFavorites,
      totalViews
    });

    res.json({
      success: true,
      stats: {
        totalPosts,
        totalFavorites,
        totalViews
      }
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user statistics',
      error: error.message
    });
  }
};

/**
 * Get user statistics with time-series data for favorites over the last 30 days
 * @route GET /api/user/stats/chart
 * @access Private
 */
const getUserStatsChart = async (req, res) => {
  try {
    const userId = req.user.id;

    // Helper function to format date in local timezone (YYYY-MM-DD)
    const formatLocalDate = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    // Get user's components
    const userComponents = await Component.find({ createdBy: userId }).select('_id');
    
    if (userComponents.length === 0) {
      // Return empty data if user has no components
      return res.json({
        success: true,
        data: Array.from({ length: 30 }, (_, i) => {
          const date = new Date();
          date.setDate(date.getDate() - (29 - i));
          return {
            date: formatLocalDate(date),
            count: 0
          };
        })
      });
    }

    const componentIds = userComponents.map(comp => comp._id);

    // Get all favorites for user's components
    const favourites = await Favourite.find({
      component: { $in: componentIds }
    }).select('createdAt').lean();

    // Create a map of dates to counts for the last 30 days
    const dateMap = new Map();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Initialize all dates with 0
    for (let i = 0; i < 30; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - (29 - i));
      const dateStr = formatLocalDate(date);
      dateMap.set(dateStr, 0);
    }

    // Count favorites by date
    favourites.forEach(fav => {
      const favDate = new Date(fav.createdAt);
      favDate.setHours(0, 0, 0, 0);
      const dateStr = formatLocalDate(favDate);
      
      if (dateMap.has(dateStr)) {
        dateMap.set(dateStr, dateMap.get(dateStr) + 1);
      }
    });

    // Convert map to array
    const chartData = Array.from(dateMap.entries()).map(([date, count]) => ({
      date,
      count
    }));

    res.json({
      success: true,
      data: chartData
    });
  } catch (error) {
    console.error('Get user stats chart error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user statistics chart',
      error: error.message
    });
  }
};

module.exports = {
    updateUsername,
    updatePassword,
    deleteUser,
    getAllUsers,
    updateProfileFields,
    getCurrentUserProfile,
    getUserById,
    getUserStats,
    getUserStatsChart
};
