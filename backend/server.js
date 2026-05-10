/**
 * server.js — Express API server for Exam PDF Analyzer
 */

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const pdfParse = require('pdf-parse');
const axios = require('axios');
const path = require('path');
const fs = require('fs');

const { extractQuestions } = require('./parser');
const { calculateScore, generateInsights } = require('./scorer');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Multer: in-memory storage (no disk writes needed)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50 MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || path.extname(file.originalname).toLowerCase() === '.pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are accepted'), false);
    }
  },
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Extracts text from a PDF buffer using pdf-parse.
 */
async function parsePDF(buffer) {
  try {
    const data = await pdfParse(buffer, {
      // Preserve whitespace for regex-based parsing
      normalizeWhitespace: false,
    });
    return data.text;
  } catch (err) {
    throw new Error(`PDF parsing failed: ${err.message}`);
  }
}

/**
 * Downloads a PDF from a public URL and returns a buffer.
 */
async function fetchPDFFromURL(url) {
  try {
    const response = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 30000,
      headers: { 'User-Agent': 'ExamAnalyzer/1.0' },
    });

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('pdf') && !url.toLowerCase().endsWith('.pdf')) {
      throw new Error('URL does not point to a PDF file');
    }

    return Buffer.from(response.data);
  } catch (err) {
    if (err.response) {
      throw new Error(`Failed to fetch PDF: HTTP ${err.response.status}`);
    }
    throw new Error(`Failed to fetch PDF: ${err.message}`);
  }
}

/**
 * Core analysis pipeline: buffer → parsed result
 */
async function analyzePDFBuffer(buffer) {
  const rawText = await parsePDF(buffer);

  if (!rawText || rawText.trim().length < 50) {
    throw new Error('PDF appears to be empty or unreadable (possibly scanned/image-only)');
  }

  const questions = extractQuestions(rawText);

  if (questions.length === 0) {
    throw new Error(
      'No questions could be extracted. Ensure the PDF contains text with "Question No.", "Status", "Given Answer", and "Possible Answer" labels.'
    );
  }

  const result = calculateScore(questions);
  const insights = generateInsights(result);

  return {
    ...result,
    insights,
    questionCount: questions.length,
    rawQuestions: questions, // include for debugging / detail view
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

/**
 * Health check
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Exam Analyzer API is running' });
});

/**
 * POST /analyze
 * Accepts: multipart PDF file OR JSON body with { url }
 */
app.post('/analyze', upload.single('pdf'), async (req, res) => {
  try {
    let buffer;

    if (req.file) {
      // File upload path
      buffer = req.file.buffer;
    } else if (req.body && req.body.url) {
      // URL path
      const { url } = req.body;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return res.status(400).json({ error: 'URL must start with http:// or https://' });
      }
      buffer = await fetchPDFFromURL(url);
    } else {
      return res.status(400).json({
        error: 'Please provide either a PDF file upload or a URL in the request body.',
      });
    }

    const result = await analyzePDFBuffer(buffer);
    res.json(result);
  } catch (err) {
    console.error('[/analyze error]', err.message);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

/**
 * Error handler for multer and other middleware errors
 */
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Exam Analyzer API running at http://localhost:${PORT}`);
  console.log(`   POST /analyze  — upload PDF or provide URL\n`);
});

module.exports = app;
