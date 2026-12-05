import { askGemini } from '../services/gemini.js';
import { Router } from 'express';
import multer from 'multer';
import pdf from 'pdf-parse/lib/pdf-parse.js';

const router = Router();

// keep the file in memory (RAM), not on disk. Max 10 MB.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
});

router.post('/upload', upload.single('contract'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }
        if (req.file.mimetype !== 'application/pdf') {
            return res.status(400).json({ error: 'Only PDF files are allowed' });
        }

        const data = await pdf(req.file.buffer);
        const text = data.text.trim();

        if (!text) {
            return res
                .status(422)
                .json({ error: 'No text found. This may be a scanned PDF.' });
        }

        const summary = await askGemini(
            `Summarize this contract in 3 short bullet points.\n\nCONTRACT:\n${text}`
        );

        res.json({
            pages: data.numpages,
            characters: text.length,
            preview: text.slice(0, 500),
            summary,
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Could not read the PDF' });
    }
});

export default router;