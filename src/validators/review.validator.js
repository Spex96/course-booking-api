const { z } = require('zod');

const createReviewSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid course id'),
  }),
  body: z.object({
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(2000).optional().default(''),
  }),
});

const listReviewsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
});

module.exports = {
  createReviewSchema,
  listReviewsQuerySchema,
};
