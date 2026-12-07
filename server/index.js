import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import uploadRoute from './routes/upload.js';
import analyzeRoute from './routes/analyze.js';

const app = express();

// Render puts a proxy in front of the app. This lets rate limiting see each visitor's real IP.
app.set('trust proxy', 1);

// only our own frontend (and localhost for development) may call this API from a browser
const allowedOrigins = [process.env.CLIENT_URL, 'http://localhost:5173'].filter(Boolean);
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

const tooMany = { error: 'Too many requests. Please wait a few minutes and try again.' };

const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  limit: 10,                // max 10 uploads per visitor per window
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany,
});

const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 25,                // max 25 AI requests per visitor per window
  standardHeaders: true,
  legacyHeaders: false,
  message: tooMany,
});

app.get('/', (req, res) => res.send('ContractLens API is running'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api/upload', uploadLimiter);
app.use('/api/contracts', aiLimiter);
app.use('/api', uploadRoute);
app.use('/api', analyzeRoute);

// catches upload errors and returns clean JSON instead of an HTML crash page
app.use((err, req, res, next) => {
  if (err.name === 'MulterError') {
    return res.status(400).json({
      error: `Upload problem: ${err.message}. The file field must be named "contract".`,
    });
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

const PORT = process.env.PORT || 5000;

// start the server only after the database is connected
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });