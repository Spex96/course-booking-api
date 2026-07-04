const express = require('express');
const router = express.Router();

const enrollmentController = require('../controllers/enrollment.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
} = require('../validators/enrollment.validator');

/**
 * @openapi
 * tags:
 *   name: Enrollments
 *   description: Course enrollments
 */

/**
 * @openapi
 * /api/enrollments:
 *   post:
 *     tags: [Enrollments]
 *     security: [{ bearerAuth: [] }]
 *     summary: Enroll the current user in a course
 *     description: |
 *       Atomic capacity check — uses a single `findOneAndUpdate` with a guard
 *       clause (`enrolledCount < capacity`) to prevent race conditions.
 *       Students can enroll in a course at most once; duplicate enrollments
 *       are rejected with 409.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [courseId]
 *             properties:
 *               courseId: { type: string }
 *     responses:
 *       201: { description: Enrolled }
 *       403: { description: Only students can enroll }
 *       404: { description: Course not found }
 *       409: { description: Already enrolled or course is full }
 */
router.post(
  '/',
  authenticate,
  authorize('student'), // only students enroll — instructors teach, admins manage
  validate(createEnrollmentSchema),
  enrollmentController.createEnrollment
);

/**
 * @openapi
 * /api/enrollments/me:
 *   get:
 *     tags: [Enrollments]
 *     security: [{ bearerAuth: [] }]
 *     summary: List the current user's enrollments (with course info populated)
 *     responses:
 *       200: { description: Enrollments }
 *       401: { description: Unauthenticated }
 */
router.get('/me', authenticate, enrollmentController.listMyEnrollments);

/**
 * @openapi
 * /api/enrollments/{id}/status:
 *   patch:
 *     tags: [Enrollments]
 *     security: [{ bearerAuth: [] }]
 *     summary: Update an enrollment's status (admin only)
 *     description: |
 *       Adjusting status keeps the course's `enrolledCount` in sync: confirming
 *       a previously-cancelled enrollment increments it (subject to capacity),
 *       cancelling a previously-active enrollment decrements it.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status: { type: string, enum: [pending, confirmed, cancelled] }
 *               paymentStatus: { type: string, enum: [unpaid, paid] }
 *     responses:
 *       200: { description: Updated }
 *       403: { description: Admin only }
 *       404: { description: Enrollment not found }
 *       409: { description: Cannot re-confirm — course at capacity }
 */
router.patch(
  '/:id/status',
  authenticate,
  authorize('admin'),
  validate(updateEnrollmentStatusSchema),
  enrollmentController.updateEnrollmentStatus
);

module.exports = router;
