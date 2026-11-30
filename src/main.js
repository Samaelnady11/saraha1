import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { PORT, validateConfig } from './config/config.service.js';
import connectDB from './DB/connection.js';
import authcontroller from './modules/auth/auth.controller.js';
import messagecontroller from './modules/message/message.controller.js';
import { userController } from './modules/user/user.controller.js';
import { globalErrorHandler } from './common/middleware/errorhandler.js';

validateConfig();

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/auth', authcontroller);
app.use('/user', userController);
app.use('/message', messagecontroller);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(globalErrorHandler);

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});