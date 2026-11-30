import mongoose from 'mongoose';
import { MessageModel } from '../../DB/model/message.model.js';
import { UserModel } from '../../DB/model/user.model.js';
import { BadRequestException, NotFoundException } from '../../common/utils/exceptions.js';



export const sendMessage = async (receiverId, { content }, senderId = null) => {
  if (!mongoose.isValidObjectId(receiverId)) throw new BadRequestException('Invalid receiver id');
  if (senderId && String(senderId) === String(receiverId))
    throw new BadRequestException('You cannot message yourself');

  const receiver = await UserModel.findOne({ _id: receiverId, deletedAt: null });
  if (!receiver) throw new NotFoundException('Receiver not found');

  const message = await MessageModel.create({ receiver: receiverId, content, sender: senderId });
  return { _id: message._id, content: message.content, createdAt: message.createdAt };
};

export const getSentMessages = async (userId) => {
  return MessageModel.find({ sender: userId, deletedAt: null })
    .select('content receiver createdAt')
    .sort({ createdAt: -1 });
};

export const getMyMessages = async (userId) => {
  return MessageModel.find({ receiver: userId, deletedAt: null })
    .select('content createdAt')
    .sort({ createdAt: -1 });
};

export const getMessage = async (userId, messageId) => {
  if (!mongoose.isValidObjectId(messageId)) throw new BadRequestException('Invalid message id');

  const message = await MessageModel.findOne({ _id: messageId, receiver: userId, deletedAt: null })
    .select('content createdAt');
  if (!message) throw new NotFoundException('Message not found');
  return message;
};

export const deleteMessage = async (userId, messageId) => {
  if (!mongoose.isValidObjectId(messageId)) throw new BadRequestException('Invalid message id');

  const message = await MessageModel.findOneAndUpdate(
    { _id: messageId, receiver: userId, deletedAt: null },
    { deletedAt: new Date() }
  );
  if (!message) throw new NotFoundException('Message not found');
};