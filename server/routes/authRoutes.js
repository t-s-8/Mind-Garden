import express from 'express';
import rateLimit from 'express-rate-limit';
import { googleLogin, register, login } from '../controllers/authController.js';

const router = express.Router();

// Per-route rate limiters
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

// Google OAuth
router.post('/google', googleLogin);

// Email/Password Authentication (rate-limited)
router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);

export default router;