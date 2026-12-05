import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import uploadRoute from './routes/upload.js';

const app = express();

app.use(cors());           // let the frontend call us
app.use(express.json());   // let us read JSON from requests

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', uploadRoute);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));