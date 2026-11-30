import { rateLimit } from 'express-rate-limit';

export const sendMessageLimiter = rateLimit({
  windowMs: 60 * 1000, // دقيقة
  limit: 5,            // 5 رسايل بس في الدقيقة من نفس الـ IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many messages, try again later' },
});