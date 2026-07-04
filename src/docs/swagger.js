/**
 * Swagger/OpenAPI component schemas. The route files declare the per-endpoint
 * docs inline via @openapi comments; this file provides the reusable component
 * schemas that those docs reference via $ref.
 */
module.exports = {
  openapi: '3.0.0',
  info: {
    title: 'Course Booking API',
    version: '1.0.0',
    description:
      'Production-quality REST API for a course booking platform. ' +
      'Built with Node.js, Express, MongoDB (Mongoose), JWT auth (access + refresh), ' +
      'Zod validation, role-based access control, and atomic capacity-checked enrollments.',
    license: { name: 'MIT' },
  },
  servers: [
    { url: '/api', description: 'API root (mounted at /api in app.js)' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['student', 'instructor', 'admin'] },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Course: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          price: { type: 'number' },
          instructorId: { type: 'string' },
          capacity: { type: 'integer' },
          enrolledCount: { type: 'integer' },
          seatsLeft: { type: 'integer' },
          category: { type: 'string' },
          startDate: { type: 'string', format: 'date-time' },
          isActive: { type: 'boolean' },
        },
      },
      CourseInput: {
        type: 'object',
        required: ['title', 'description', 'capacity', 'category', 'startDate'],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 140 },
          description: { type: 'string', maxLength: 4000 },
          price: { type: 'number', minimum: 0, default: 0 },
          capacity: { type: 'integer', minimum: 1, maximum: 10000 },
          category: {
            type: 'string',
            enum: ['programming', 'design', 'business', 'marketing', 'data-science', 'languages', 'music', 'photography', 'other'],
          },
          startDate: { type: 'string', format: 'date-time' },
          isActive: { type: 'boolean', default: true },
        },
      },
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string' },
              message: { type: 'string' },
              details: { type: 'array', items: { type: 'object' } },
              requestId: { type: 'string' },
            },
          },
        },
      },
    },
  },
};
