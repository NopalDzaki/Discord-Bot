import rateLimit from 'express-rate-limit';

export const rateLimiter = rateLimit({
  windowMs: 60 * 1000,    // 60-second window
  max: 10,                // 10 requests per window per IP
  standardHeaders: true,  // RateLimit-* headers
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ success: false, error: 'Too many requests' });
  },
});
