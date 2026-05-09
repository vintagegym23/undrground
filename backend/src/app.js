'use strict';

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const corsConfig = require('./config/cors');
const { globalLimiter } = require('./middleware/rateLimiter.middleware');
const { errorHandler } = require('./middleware/errorHandler.middleware');
const apiRoutes = require('./routes/index');

const app = express();

app.set('trust proxy', 1);

const helmetConfig = process.env.NODE_ENV === 'development'
  ? helmet({ contentSecurityPolicy: { directives: { scriptSrc: ["'self'", 'blob:'] } } })
  : helmet();

app.use(helmetConfig);
app.use(cors(corsConfig));
app.use(express.json({ limit: '50kb' }));
app.use(morgan('combined'));
app.use(globalLimiter);

app.get('/', (req, res) => {
  res.json({ message: 'UNDRGROUND API', version: '1.0.0', status: 'running' });
});

app.use('/api', apiRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', message: `Cannot ${req.method} ${req.path}` });
});

app.use(errorHandler);

module.exports = app;
