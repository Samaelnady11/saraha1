import { Router } from 'express';
import * as messageService from './message.service.js';
import { asyncHandler } from '../../common/utils/exceptions.js';
import { auth, optionalAuth } from '../../common/middleware/authentication.js';
import { validation } from '../../common/middleware/validation.js';
import { sendMessageSchema } from './message.validation.js';
import { sendMessageLimiter } from '../../common/middleware/rateLimit.js';
import { fromWhere } from '../../common/middleware/fromWhere.js';

const messagecontroller = Router();
messagecontroller.post(
  '/send/:receiverId',
  sendMessageLimiter,
  optionalAuth,
  fromWhere,
  validation(sendMessageSchema),
  asyncHandler(async (req, res) => {
    console.log('FROM:', req.clientIp, req.location);
    const { params, body } = req.validate;
    const message = await messageService.sendMessage(params.receiverId, body, req.senderId);
    res.status(201).json({ message: 'message sent', data: message });
  })
);

messagecontroller.get('/sent', auth(), asyncHandler(async (req, res) => {
  const messages = await messageService.getSentMessages(req.user._id);
  res.status(200).json({ message: 'done', data: messages });
}));

messagecontroller.get('/', auth(), asyncHandler(async (req, res) => {
  const messages = await messageService.getMyMessages(req.user._id);
  res.status(200).json({ message: 'done', data: messages });
}));

messagecontroller.get('/:id', auth(), asyncHandler(async (req, res) => {
  const message = await messageService.getMessage(req.user._id, req.params.id);
  res.status(200).json({ message: 'done', data: message });
}));

messagecontroller.delete('/:id', auth(), asyncHandler(async (req, res) => {
  await messageService.deleteMessage(req.user._id, req.params.id);
  res.status(200).json({ message: 'message deleted' });
}));

export default messagecontroller;