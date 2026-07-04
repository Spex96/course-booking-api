const { z } = require('zod');

const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80),
    email: z.string().email().max(254),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      // Light policy: at least one letter and one number. We deliberately keep
      // this simple — the goal is to reject obviously weak passwords, not to
      // impose NIST-grade composition rules in a portfolio project.
      .regex(/[A-Za-z]/, 'Password must contain at least one letter')
      .regex(/[0-9]/, 'Password must contain at least one number'),
    role: z.enum(['student', 'instructor']).default('student'),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: z.string().email(),
    password: z.string().min(1),
  }),
});

const refreshSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(10).optional(),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
};
