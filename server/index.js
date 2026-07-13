import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Entry from './models/Entry.js';
import authRoutes from './routes/authRoutes.js';
import { protect } from './middleware/auth.js';

const app = express();
app.set('trust proxy', 1);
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
    const error = new Error('CORS policy: Origin not allowed');
    error.status = 403;
    return callback(error);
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
  try {
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      return res.status(400).json({ error: 'Text is required.' });
    }
    if (text.length > 10000) {
      return res.status(400).json({ error: 'Text must be 10,000 characters or fewer.' });
    }
    if (!process.env.OPENROUTER_API_KEY) {
      return res.status(503).json({ error: 'Journal analysis is not configured.' });
    }

    const prompt = `
   Analyze the following journal entry and extract behavioral data.
   You must return a valid JSON object matching this schema strictly.

   Schema:
   {
   "moodScore": number between 1 and 10,
   "persona": "a distinct two-word descriptor of the emotional state",
   "color": "a hex color code representing the mood"
   }

      Journal Entry: "${text}"
    `;

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'meta-llama/llama-3-8b-instruct:free',
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (!response.ok) {
      throw new Error(`OpenRouter API responded with status ${response.status}`);
    }

    const data = await response.json();
    const textResponse = data.choices?.[0]?.message?.content;
    if (!textResponse) {
      throw new Error('OpenRouter API returned an empty response');
    }

    let analysis;
    try {
      analysis = JSON.parse(textResponse);
    } catch {
      // Fallback if free models return markdown-wrapped JSON (e.g. ```json ... ```)
      const jsonMatch = textResponse.match(/```json\s*([\s\S]*?)\s*```/) || textResponse.match(/```\s*([\s\S]*?)\s*```/);
      if (jsonMatch && jsonMatch[1]) {
        try {
          analysis = JSON.parse(jsonMatch[1]);
        } catch {
          return res.status(502).json({ error: 'Journal analysis returned an invalid response.' });
        }
      } else {
        return res.status(502).json({ error: 'Journal analysis returned an invalid response.' });
      }
    }

    const moodScore = Number(analysis.moodScore);
    // Growth scale remains required by the existing Entry model; derive it from Gemini's required mood score.
    const growthScale = Math.min(5, Math.max(1, Math.ceil(moodScore / 2)));
    const persona = typeof analysis.persona === 'string' ? analysis.persona.trim() : '';
    const color = typeof analysis.color === 'string' ? analysis.color.trim() : '';
    if (
      !Number.isInteger(moodScore) || moodScore < 1 || moodScore > 10 ||
      !Number.isInteger(growthScale) || growthScale < 1 || growthScale > 5 ||
      !persona || persona.length > 100 || !/^#[0-9a-f]{6}$/i.test(color)
    ) {
      return res.status(502).json({ error: 'Journal analysis returned invalid values.' });
    }

    // Save to MongoDB with the USER ID from the token
    const entry = new Entry({
      text,
      moodScore,
      persona,
      color,
      growthScale,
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
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected successfully');
};

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required.');
  }
  await connectDB();
  return app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    console.log(`CORS enabled for: ${ALLOWED_ORIGINS.join(', ')}`);
  });

};

// Centralized error handler (must be registered after all routes and before listening).
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  const safe = { error: err.status === 403 ? err.message : 'Internal Server Error' };
  if (process.env.NODE_ENV !== 'production' && err.status !== 403) {
    safe.details = err.message;
  }
  res.status(err.status || 500).json(safe);
});

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch((error) => {
    console.error('Server startup failed:', error.message);
    process.exit(1);
  });
}

export { app, connectDB, startServer };
