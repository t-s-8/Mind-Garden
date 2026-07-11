//controls google authentication, sends and recive data, whether the user id is there or not
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import jwt from 'jsonwebtoken';

const FALLBACK_GOOGLE_CLIENT_ID = '867761111023-ip4ho6cbv528t2hrop1945i909simsdl.apps.googleusercontent.com';
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || FALLBACK_GOOGLE_CLIENT_ID;
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

// Helper to create JWT token
const createToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// Google OAuth Login
export const googleLogin = async (req, res) => {
  // Accept both 'credential' (from @react-oauth/google) and 'token' for backwards compatibility
  const googleToken = req.body.credential || req.body.token;

  if (!googleToken) {
    return res.status(400).json({ error: "No credential provided" });
  }

  try {
    // 1. Verify Google Token
    const ticket = await client.verifyIdToken({
      idToken: googleToken,
      audience: GOOGLE_CLIENT_ID,
    });
    const { name, email, picture, sub } = ticket.getPayload();

    // 2. Find or Create User in MongoDB
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ name, email, avatar: picture, googleId: sub });
    } else if (!user.googleId) {
      // Link Google account to existing email/password user
      user.googleId = sub;
      user.avatar = picture;
      await user.save();
    }

    // 3. Create your own JWT for the Mind Garden session
    const token = createToken(user._id);

    res.status(200).json({ user, token });
  } catch (error) {
    // More helpful logging and messaging to help debug common issues (invalid token, audience mismatch)
    console.error('Google auth error:', error?.message || error);
    const safeMsg = process.env.NODE_ENV === 'production' ? 'Google Authentication failed' : `Google Authentication failed: ${error?.message || error}`;
    res.status(400).json({ error: safeMsg });
  }
};

// Email/Password Registration
export const register = async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: "Please provide name, email, and password" });
  }

  // Strong password requirements: 8+ chars, 1 uppercase, 1 number, 1 special char
  const strongPassword = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;
  if (!strongPassword.test(password)) {
    return res.status(400).json({ error: "Password must be at least 8 characters and include 1 uppercase letter, 1 number, and 1 special character" });
  }

  try {
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    // Create new user (password will be hashed by pre-save hook)
    const user = await User.create({ name, email, password });

    // Create JWT token
    const token = createToken(user._id);

    // Return user without password
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
    };

    res.status(201).json({ user: userResponse, token });
  } catch (error) {
    console.error('Registration error:', error);
    const msg = process.env.NODE_ENV === 'production' ? 'Registration failed' : 'Registration failed: ' + error.message;
    res.status(500).json({ error: msg });
  }
};

// Email/Password Login
export const login = async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const { password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Please provide email and password" });
  }

  try {
    // Find user by email
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Check if user has a password (might be Google-only account)
    if (!user.password) {
      return res.status(401).json({ error: "This account uses Google Sign-In. Please use Google to login." });
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    // Create JWT token
    const token = createToken(user._id);

    // Return user without password
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
    };

    res.status(200).json({ user: userResponse, token });
  } catch (error) {
    console.error('Login error:', error);
    const msg = process.env.NODE_ENV === 'production' ? 'Login failed' : 'Login failed: ' + error.message;
    res.status(500).json({ error: msg });
  }
};
