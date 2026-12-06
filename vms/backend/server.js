require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const { seedHostsIfEmpty } = require('./seed');

const app = express();
const server = http.createServer(app);

const origin = process.env.CLIENT_ORIGIN
  ? [
      ...process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean),
      /^http:\/\/(localhost|127\.0\.0\.1):\d+$/,
    ]
  : '*';

const io = new Server(server, {
  cors: { origin },
});

app.use(cors({ origin, credentials: true }));
app.use(express.json());
app.set('io', io);

const mongoUri =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017/visitor_management';

let dbConnectPromise = null;
let seeded = false;

async function ensureDbConnected() {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!dbConnectPromise) {
    dbConnectPromise = mongoose
      .connect(mongoUri, {
        serverSelectionTimeoutMS: 10000,
      })
      .then(async () => {
        console.log('MongoDB connected');
        if (!seeded) {
          seeded = true;
          await seedHostsIfEmpty();
        }
      })
      .catch((err) => {
        dbConnectPromise = null;
        console.error('MongoDB connection failed:', err.message);
        throw err;
      });
  }

  await dbConnectPromise;
}

app.use(async (req, res, next) => {
  if (req.path === '/api/health') return next();
  try {
    await ensureDbConnected();
    next();
  } catch (err) {
    next(err);
  }
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/hosts', require('./routes/hostRoutes'));
app.use('/api', require('./routes/visitRoutes'));

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error('Request error:', err.message);
  res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
});

io.on('connection', (s) => console.log('Socket connected:', s.id));

if (!process.env.VERCEL) {
  ensureDbConnected().then(() => {
    const port = Number(process.env.PORT) || 5000;
    server.listen(port, () => console.log(`Server running on port ${port}`));

    const shutdown = () => {
      io.close();
      server.closeAllConnections?.();
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 500).unref();
    };

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
    process.once('SIGUSR2', shutdown);
  });
}

module.exports = app;