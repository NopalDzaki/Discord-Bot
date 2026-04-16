import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

/**
 * JWT authentication middleware.
 * No-op if JWT_SECRET is not configured — allows open access for development.
 */
export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip auth if JWT_SECRET is not set
  if (!config.JWT_SECRET) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    res.status(401).json({ success: false, error: 'Unauthorized' });
    return;
  }

  try {
    jwt.verify(token, config.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ success: false, error: 'Unauthorized' });
  }
}
