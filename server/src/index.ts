import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import habitsRoutes from './routes/habits.js';
import recordsRoutes from './routes/records.js';
import analyticsRoutes from './routes/analytics.js';
import reflectionsRoutes from './routes/reflections.js';
import preferencesRoutes from './routes/preferences.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

const allowedOrigins = env.clientUrl
  .split(',')
  .map((u) => u.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(cleanOrigin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '5mb' }));

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'RITUAL API',
    tagline: 'Progress, by practice.',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'RITUAL API',
    tagline: 'Progress, by practice.',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/habits', habitsRoutes);
app.use('/api/records', recordsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reflections', reflectionsRoutes);
app.use('/api/preferences', preferencesRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function start() {
  try {
    await connectDB();
    app.listen(env.port, () => {
      console.log(`▪ RITUAL API running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start RITUAL server:', err);
    process.exit(1);
  }
}

start();
