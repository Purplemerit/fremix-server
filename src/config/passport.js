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


passport.use('google',
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID || 'dummy',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'dummy',
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      scope: ['profile', 'email']
    },
    async (accessToken, refreshToken, profile, done) => {
      console.log("=== [passport.js] Google profile ===", JSON.stringify(profile, null, 2));
      console.log("=== [passport.js] Google profile.photos ===", JSON.stringify(profile.photos, null, 2));
      try {
        // Check if user already exists
        let user = await User.findOne({
          $or: [
            { providerId: profile.id, provider: 'google' },
            { email: profile.emails[0].value }
          ]
        });

        if (user) {
          // Always update provider, providerId, and avatar to current Google login
          user.provider = 'google';
          user.providerId = profile.id;
          user.avatar = profile.photos?.[0]?.value || user.avatar;
          await user.save();
          console.log("=== [passport.js] Returning user after Google login ===", user);
          console.log("=== [passport.js] user.avatar after Google login ===", user.avatar);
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

        console.log("=== [passport.js] Created new user from Google login ===", user);
        console.log("=== [passport.js] user.avatar after Google login ===", user.avatar);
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
      callbackURL: process.env.GITHUB_CALLBACK_URL,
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
          // Always update provider, providerId, and avatar to current GitHub login
          user.provider = 'github';
          user.providerId = profile.id;
          user.avatar = profile.photos?.[0]?.value || user.avatar;
          await user.save();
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
