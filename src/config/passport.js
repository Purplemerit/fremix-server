const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User.model');

// Serialize user to session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// Google OAuth Strategy
console.log('Configuring Google OAuth Strategy...');
console.log('Google Client ID:', process.env.GOOGLE_CLIENT_ID ? 'Set' : 'Not set');
console.log('Google Client Secret:', process.env.GOOGLE_CLIENT_SECRET ? 'Set' : 'Not set');

passport.use('google',
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID || 'dummy',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'dummy',
      callbackURL: `${process.env.BETTER_AUTH_URL}/api/auth/google/callback`,
      scope: ['profile', 'email']
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists
        let user = await User.findOne({
          $or: [
            { providerId: profile.id, provider: 'google' },
            { email: profile.emails[0].value }
          ]
        });

        if (user) {
          // Update user if found with email but not linked to Google
          if (!user.providerId) {
            user.provider = 'google';
            user.providerId = profile.id;
            user.avatar = profile.photos?.[0]?.value || user.avatar;
            await user.save();
          }
          return done(null, user);
        }

        // Create new user if not exists
        user = await User.create({
          name: profile.displayName,
          email: profile.emails[0].value,
          provider: 'google',
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value || null
        });

        done(null, user);
      } catch (error) {
        console.error('Google OAuth error:', error);
        done(error, null);
      }
    }
  )
);
console.log('Google OAuth Strategy configured');

// GitHub OAuth Strategy
console.log('Configuring GitHub OAuth Strategy...');
console.log('GitHub Client ID:', process.env.GITHUB_CLIENT_ID ? 'Set' : 'Not set');
console.log('GitHub Client Secret:', process.env.GITHUB_CLIENT_SECRET ? 'Set' : 'Not set');

passport.use('github',
  new GitHubStrategy(
    {
      clientID: process.env.GITHUB_CLIENT_ID || 'dummy',
      clientSecret: process.env.GITHUB_CLIENT_SECRET || 'dummy',
      callbackURL: `${process.env.BETTER_AUTH_URL}/api/auth/github/callback`,
      scope: ['user:email']
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Get primary email from GitHub
        const email = profile.emails?.[0]?.value || `${profile.username}@github.local`;

        // Check if user already exists
        let user = await User.findOne({
          $or: [
            { providerId: profile.id, provider: 'github' },
            { email: email }
          ]
        });

        if (user) {
          // Update user if found with email but not linked to GitHub
          if (!user.providerId) {
            user.provider = 'github';
            user.providerId = profile.id;
            user.avatar = profile.photos?.[0]?.value || user.avatar;
            await user.save();
          }
          return done(null, user);
        }

        // Create new user if not exists
        user = await User.create({
          name: profile.displayName || profile.username,
          email: email,
          provider: 'github',
          providerId: profile.id,
          avatar: profile.photos?.[0]?.value || null
        });

        done(null, user);
      } catch (error) {
        console.error('GitHub OAuth error:', error);
        done(error, null);
      }
    }
  )
);
console.log('GitHub OAuth Strategy configured');

module.exports = passport;
