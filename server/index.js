import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Entry from './models/Entry.js';
import OpenAI from "openai";
import authRoutes from './routes/authRoutes.js';
import { protect } from './middleware/auth.js';

const app = express();
const PORT = process.env.PORT || 5050; // Use 5050 to avoid macOS port 5000 conflict

// --- Middleware ---
// Security HTTP headers with COOP disabled for Google OAuth to work
app.use(helmet({
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false
}));

// Explicitly remove COOP header to allow Google OAuth
app.use((req, res, next) => {
  res.removeHeader('cross-origin-opener-policy');
  next();
});

// CORS - allow local dev origins (supports both 5173 and 5174) + dynamic FRONTEND_URL
const DEFAULT_CLIENT = process.env.CLIENT_URL || 'http://localhost:5173';
const FRONTEND_URL = process.env.FRONTEND_URL;

const ALLOWED_ORIGINS = [
  DEFAULT_CLIENT,
  'http://localhost:5174',
  ...(FRONTEND_URL ? [FRONTEND_URL] : []) // Add FRONTEND_URL if it exists
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like curl, mobile apps)
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new Error('CORS policy: Origin not allowed'));
  },
  credentials: true,
}));

// Body parsing with size limits (auth routes need larger limit for Google credentials)
app.use(express.json({ limit: '50kb' }));
app.use(express.urlencoded({ extended: true, limit: '50kb' }));

// Data sanitization against NoSQL injection (apply before auth routes to exclude them)
// Manual sanitization in controllers is safer than express-mongo-sanitize for newer Express

// XSS sanitization - SKIP for auth routes (credentials are JWTs, not user input)
// We'll apply xss() selectively after auth routes

// --- AI Setup (Groq) ---
const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

// --- Rate Limiters ---
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' }
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many accounts created from this IP. Try again later.' }
});

const journalLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests to journal API. Slow down.' }
});

// --- Auth Routes ---
// Apply register/login limiters at route level inside authRoutes (see routes file)
app.use('/api/auth', authRoutes); // Exposes /api/auth/google, /api/auth/register, /api/auth/login

// --- Journal routes rate limit (protected) ---
app.use('/api/journal', journalLimiter);

// --- Journal Analysis Route (Protected) ---
app.post('/api/journal', protect, async (req, res) => {
  console.log("🚀 AUTHENTICATED USER PLANTING:", req.user.id);
  
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Text is required.' });
    }

    // Call Groq AI for analysis
    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: "You are a journal analyzer. Return ONLY a valid JSON object with keys: moodScore (1-10), persona (string), color (hex string), and growthScale (1-5)."
        },
        { role: "user", content: text }
      ],
      response_format: { type: "json_object" }
    });

    const analysis = JSON.parse(completion.choices[0].message.content);

    // Save to MongoDB with the USER ID from the token
    const entry = new Entry({
      text,
      moodScore: analysis.moodScore,
      persona: analysis.persona,
      color: analysis.color,
      growthScale: analysis.growthScale,
      user: req.user.id // Critical: Links entry to the logged-in user
    });
    
    const savedEntry = await entry.save();
    res.status(201).json(savedEntry);

  } catch (error) {
    console.error("Journal Error:", error);
    res.status(500).json({ error: "Failed to process entry" });
  }
});

// --- History Route (Protected) ---
app.get('/api/history', protect, async (req, res) => {
  try {
    // Only fetch entries belonging to this specific user
    const entries = await Entry.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(entries);
  } catch (error) {
    console.error("History Error:", error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

// --- Basic Root Route ---
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Mind Garden API' });
});

// --- Database & Server Start ---
const connectDB = async () => {
  try {
    if (process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log('MongoDB connected successfully');
    } else {
      console.error('MONGODB_URI not found in .env');
    }
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const startServer = async () => {
  await connectDB();
  const server = app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`CORS enabled for: ${ALLOWED_ORIGINS.join(', ')}`);
  });

  // Centralized error handler (last middleware)
  app.use((err, req, res, next) => {
    console.error('Unhandled Error:', err);
    const safe = { error: 'Internal Server Error' };
    if (process.env.NODE_ENV !== 'production') {
      safe.details = err.message;
    }
    res.status(err.status || 500).json(safe);
  });
  return server;
};

startServer();