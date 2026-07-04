const { z } = require('zod');

const createEnrollmentSchema = z.object({
  body: z.object({
    courseId: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid courseId'),
  }),
});

const updateEnrollmentStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, 'Invalid enrollment id'),
  }),
  body: z.object({
    status: z.enum(['pending', 'confirmed', 'cancelled']),
    paymentStatus: z.enum(['unpaid', 'paid']).optional(),
  }),
});

module.exports = {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
};
