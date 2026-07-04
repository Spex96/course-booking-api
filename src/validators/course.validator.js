const { z } = require('zod');

const CATEGORIES = [
  'programming',
  'design',
  'business',
  'marketing',
  'data-science',
  'languages',
  'music',
  'photography',
  'other',
];

const idParamSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid course id'),
  }),
});

const createCourseSchema = z.object({
  body: z.object({
    title: z.string().min(3).max(140),
    description: z.string().min(1).max(4000),
    price: z.number().min(0).max(100000).default(0),
    capacity: z.number().int().min(1).max(10000),
    category: z.enum(CATEGORIES),
    startDate: z.coerce.date(),
    isActive: z.boolean().default(true),
  }),
});

const updateCourseSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid course id'),
  }),
  body: z
    .object({
      title: z.string().min(3).max(140).optional(),
      description: z.string().min(1).max(4000).optional(),
      price: z.number().min(0).max(100000).optional(),
      capacity: z.number().int().min(1).max(10000).optional(),
      category: z.enum(CATEGORIES).optional(),
      startDate: z.coerce.date().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: 'At least one field must be provided to update',
    }),
});

const listCoursesQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    category: z.enum(CATEGORIES).optional(),
    isActive: z.enum(['true', 'false']).optional(),
    sort: z
      .enum(['createdAt', '-createdAt', 'price', '-price', 'title', '-title', 'startDate', '-startDate'])
      .default('-createdAt'),
    search: z.string().min(1).max(200).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
  }),
});

module.exports = {
  CATEGORIES,
  idParamSchema,
  createCourseSchema,
  updateCourseSchema,
  listCoursesQuerySchema,
};
