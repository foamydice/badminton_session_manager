const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');
const sessionRoutes = require('./routes/sessions');

// The pool is passed in so tests can use an in-memory database.
function createApp(pool) {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/auth', authRoutes(pool));
  app.use('/sessions', sessionRoutes(pool));

  return app;
}

module.exports = { createApp };
