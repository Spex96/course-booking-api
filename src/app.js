const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middlewares/rateLimit.middleware');
const { requestId, notFound, errorHandler } = require('./middlewares/error.middleware');
const swaggerDefinition = require('./docs/swagger');

const app = express();

// ─── Security & infra middleware ───────────────────────────────
app.use(helmet());
app.use(cors({
  origin: env.corsOrigin.includes('*') ? true : env.corsOrigin,
  credentials: true,
}));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(requestId);

// Logging — skip in tests for cleaner output.
if (!env.isTest) {
  app.use(morgan(env.isProduction ? 'combined' : 'dev'));
}

// API-wide rate limit (less aggressive than the login limiter).
app.use('/api', apiLimiter);

// ─── Routes ────────────────────────────────────────────────────
app.use('/api', routes);

// ─── Swagger / OpenAPI docs ────────────────────────────────────
const swaggerSpec = swaggerJsdoc({
  definition: swaggerDefinition,
  apis: ['./src/routes/*.js'],
});

app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Course Booking API — Docs',
  })
);
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

// ─── 404 + centralized error handler (must be last) ────────────
app.use(notFound);
app.use(errorHandler);

module.exports = app;
