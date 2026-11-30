import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

messageSchema.index({ receiver: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });

export const MessageModel = mongoose.model('Message', messageSchema);