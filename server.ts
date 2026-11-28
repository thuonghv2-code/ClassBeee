import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  assessSpeakingPerformance,
  assessWritingSubmission,
  explainVocabularyInContext,
  formatGeminiError,
  generateListeningExercise,
  generatePersonalizedRecommendations,
  generateReadingExercise,
  generateSpeakingPartnerTurn,
  generateSpeechAudio,
} from './server/geminiService.ts';

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_AUDIO_MIME_PREFIXES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/mp3'];

// Simple per-IP in-memory rate limiter for AI endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function rateLimitAI(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (entry.count >= 45) {
    return res.status(429).json({
      error: 'Too many AI requests in one minute. Please wait a moment before trying again.',
      code: 'RATE_LIMITED',
    });
  }
  entry.count += 1;
  next();
}

function validateAudioPayload(base64?: string, mimeType?: string): string | null {
  if (!base64 && !mimeType) return null;
  if (!base64 || typeof base64 !== 'string') return 'Invalid audio data.';
  if (!mimeType || typeof mimeType !== 'string') return 'Missing audio MIME type.';
  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_PREFIXES.some((prefix) => normalizedMime === prefix)) {
    return `Unsupported audio format (${normalizedMime}).`;
  }
  // Max ~10MB binary (~13.5MB base64)
  if (base64.length > 14_000_000) {
    return 'Audio recording is too large (max 10 MB). Please keep recordings under 2 minutes.';
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  // Health check (never leaks secrets)
  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({ ok: true, aiConfigured: hasKey });
  });

  // 1. Generate Reading Exercise
  app.post('/api/generate-reading', rateLimitAI, async (req, res) => {
    try {
      const { topic, topicName, part, difficulty } = req.body || {};
      if (!topic || !part || !difficulty) {
        return res.status(400).json({ error: 'Missing topic, part, or difficulty.' });
      }
      const data = await generateReadingExercise({
        topic: String(topic),
        topicName: String(topicName || topic),
        part: String(part),
        difficulty: String(difficulty),
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 2. Generate Listening Exercise
  app.post('/api/generate-listening', rateLimitAI, async (req, res) => {
    try {
      const { topic, topicName, part, difficulty } = req.body || {};
      if (!topic || !part || !difficulty) {
        return res.status(400).json({ error: 'Missing topic, part, or difficulty.' });
      }
      const data = await generateListeningExercise({
        topic: String(topic),
        topicName: String(topicName || topic),
        part: String(part),
        difficulty: String(difficulty),
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 3. Generate TTS Audio
  app.post('/api/generate-audio', rateLimitAI, async (req, res) => {
    try {
      const { text, scriptLines, accent, voiceGender } = req.body || {};
      if (!text && (!Array.isArray(scriptLines) || scriptLines.length === 0)) {
        return res.status(400).json({ error: 'Provide text or scriptLines to synthesize.' });
      }
      const data = await generateSpeechAudio({
        text: text ? String(text).slice(0, 5000) : undefined,
        scriptLines: Array.isArray(scriptLines) ? scriptLines : undefined,
        accent: accent === 'American' ? 'American' : 'British',
        voiceGender: voiceGender === 'male' ? 'male' : 'female',
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 4. AI Speaking Conversation Turn
  app.post('/api/speaking/converse', rateLimitAI, async (req, res) => {
    try {
      const {
        scenarioTitle,
        part,
        mode,
        history,
        studentAudioBase64,
        studentAudioMimeType,
        studentTypedText,
        accent,
        includeAudio,
      } = req.body || {};

      const audioErr = validateAudioPayload(studentAudioBase64, studentAudioMimeType);
      if (audioErr) return res.status(400).json({ error: audioErr });

      if (!studentAudioBase64 && (!studentTypedText || !String(studentTypedText).trim())) {
        return res.status(400).json({ error: 'Please record your voice or type a response first.' });
      }

      const data = await generateSpeakingPartnerTurn({
        scenarioTitle: String(scenarioTitle || 'B1 Speaking'),
        part: String(part || 'part1'),
        mode: mode === 'exam' ? 'exam' : 'practice',
        history: Array.isArray(history) ? history.slice(-16) : [],
        studentAudioBase64,
        studentAudioMimeType: studentAudioMimeType ? studentAudioMimeType.split(';')[0].trim() : undefined,
        studentTypedText: studentTypedText ? String(studentTypedText).slice(0, 2000) : undefined,
        accent: accent === 'American' ? 'American' : 'British',
        includeAudio: Boolean(includeAudio),
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 5. AI Speaking Assessment
  app.post('/api/speaking/assess', rateLimitAI, async (req, res) => {
    try {
      const {
        scenarioId,
        scenarioTitle,
        part,
        topic,
        promptQuestion,
        transcriptHistory,
        audioBase64,
        audioMimeType,
      } = req.body || {};

      const audioErr = validateAudioPayload(audioBase64, audioMimeType);
      if (audioErr) return res.status(400).json({ error: audioErr });

      const data = await assessSpeakingPerformance({
        scenarioId: String(scenarioId || 'custom'),
        scenarioTitle: String(scenarioTitle || 'B1 Speaking'),
        part: String(part || 'part1'),
        topic: String(topic || 'daily-life'),
        promptQuestion: String(promptQuestion || ''),
        transcriptHistory: Array.isArray(transcriptHistory) ? transcriptHistory : [],
        audioBase64,
        audioMimeType: audioMimeType ? audioMimeType.split(';')[0].trim() : undefined,
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 6. AI Writing Assessment
  app.post('/api/writing/assess', rateLimitAI, async (req, res) => {
    try {
      const { taskId, taskTitle, part, promptText, bulletPoints, text, versionNumber } = req.body || {};
      const cleaned = String(text || '').trim();
      if (cleaned.length < 15) {
        return res.status(400).json({ error: 'Please write at least a few sentences (15+ characters) before submitting.' });
      }
      if (cleaned.length > 6000) {
        return res.status(400).json({ error: 'Submission is too long (max 6000 characters).' });
      }

      const data = await assessWritingSubmission({
        taskId: String(taskId || 'writing-task'),
        taskTitle: String(taskTitle || 'Writing Task'),
        part: String(part || 'part1-email'),
        promptText: String(promptText || ''),
        bulletPoints: Array.isArray(bulletPoints) ? bulletPoints.map(String) : [],
        text: cleaned,
        versionNumber: Number(versionNumber) || 1,
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 7. Vocabulary Explainer
  app.post('/api/vocabulary/explain', rateLimitAI, async (req, res) => {
    try {
      const { word, contextSentence, topic } = req.body || {};
      const cleaned = String(word || '').trim();
      if (!cleaned || cleaned.length > 80) {
        return res.status(400).json({ error: 'Please select a valid word or short phrase.' });
      }
      const data = await explainVocabularyInContext({
        word: cleaned,
        contextSentence: contextSentence ? String(contextSentence).slice(0, 400) : undefined,
        topic: topic ? String(topic) : undefined,
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // 8. Personalized Learning Recommendations
  app.post('/api/recommendations', rateLimitAI, async (req, res) => {
    try {
      const { skillStats, recentMistakes, dueFlashcardsCount, dailyGoalMinutes } = req.body || {};
      const data = await generatePersonalizedRecommendations({
        skillStats: skillStats || {},
        recentMistakes: Array.isArray(recentMistakes) ? recentMistakes.map(String) : [],
        dueFlashcardsCount: Number(dueFlashcardsCount) || 0,
        dailyGoalMinutes: Number(dailyGoalMinutes) || 15,
      });
      res.json(data);
    } catch (err) {
      const { status, message, code } = formatGeminiError(err);
      res.status(status).json({ error: message, code });
    }
  });

  // Mount Vite middleware in development, or serve static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PETify server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PETify server:', err);
  process.exit(1);
});
