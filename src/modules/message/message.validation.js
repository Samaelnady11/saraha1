import { z } from 'zod';

export const sendMessageSchema = (lang) =>
  z.object({
    params: z.object({ receiverId: z.string().length(24) }),
    body: z.object({ content: z.string().trim().min(1).max(1000) }).strict(),
  });