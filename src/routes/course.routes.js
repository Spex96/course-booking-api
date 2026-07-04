const express = require('express');
const router = express.Router();

const courseController = require('../controllers/course.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createCourseSchema,
  updateCourseSchema,
  listCoursesQuerySchema,
  idParamSchema,
} = require('../validators/course.validator');

const reviewRoutes = require('./review.routes');

/**
 * @openapi
 * tags:
 *   name: Courses
 *   description: Course catalog CRUD
 */

/**
 * @openapi
 * /api/courses:
 *   get:
 *     tags: [Courses]
 *     summary: List courses (paginated, filterable, searchable)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *       - in: query
 *         name: category
 *         schema: { type: string, enum: [programming, design, business, marketing, data-science, languages, music, photography, other] }
 *       - in: query
 *         name: isActive
 *         schema: { type: string, enum: [true, false] }
 *       - in: query
 *         name: sort
 *         schema: { type: string, enum: [createdAt, -createdAt, price, -price, title, -title, startDate, -startDate], default: -createdAt }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Case-insensitive search on title and description
 *       - in: query
 *         name: minPrice
 *         schema: { type: number, minimum: 0 }
 *       - in: query
 *         name: maxPrice
 *         schema: { type: number, minimum: 0 }
 *     responses:
 *       200:
 *         description: Paginated course list
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { type: array, items: { $ref: '#/components/schemas/Course' } }
 *                 meta:
 *                   type: object
 *                   properties:
 *                     pagination:
 *                       type: object
 *                       properties:
 *                         page: { type: integer }
 *                         limit: { type: integer }
 *                         total: { type: integer }
 *                         totalPages: { type: integer }
 *                         hasNextPage: { type: boolean }
 *                         hasPrevPage: { type: boolean }
 */
router.get('/', validate(listCoursesQuerySchema), courseController.listCourses);

/**
 * @openapi
 * /api/courses/{id}:
 *   get:
 *     tags: [Courses]
 *     summary: Get a single course by id
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Course }
 *       404: { description: Not found }
 */
router.get('/:id', validate(idParamSchema), courseController.getCourse);

/**
 * @openapi
 * /api/courses:
 *   post:
 *     tags: [Courses]
 *     security: [{ bearerAuth: [] }]
 *     summary: Create a course (instructor or admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CourseInput' }
 *     responses:
 *       201: { description: Created }
 *       401: { description: Unauthenticated }
 *       403: { description: Forbidden (wrong role) }
 */
router.post(
  '/',
  authenticate,
  authorize('instructor', 'admin'),
  validate(createCourseSchema),
  courseController.createCourse
);

/**
 * @openapi
 * /api/courses/{id}:
 *   put:
 *     tags: [Courses]
 *     security: [{ bearerAuth: [] }]
 *     summary: Update a course (owner instructor or admin)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CourseInput' }
 *     responses:
 *       200: { description: Updated }
 *       403: { description: Not the owner }
 *       404: { description: Not found }
 */
router.put(
  '/:id',
  authenticate,
  authorize('instructor', 'admin'),
  validate(updateCourseSchema),
  courseController.updateCourse
);

/**
 * @openapi
 * /api/courses/{id}:
 *   delete:
 *     tags: [Courses]
 *     security: [{ bearerAuth: [] }]
 *     summary: Delete a course (owner instructor or admin). Cancels active enrollments.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Deleted }
 *       403: { description: Not the owner }
 *       404: { description: Not found }
 */
router.delete(
  '/:id',
  authenticate,
  authorize('instructor', 'admin'),
  validate(idParamSchema),
  courseController.deleteCourse
);

// Nested reviews resource: /api/courses/:id/reviews
router.use('/:id/reviews', reviewRoutes);

module.exports = router;
