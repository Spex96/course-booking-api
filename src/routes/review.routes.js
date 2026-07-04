const express = require('express');
const router = express.Router({ mergeParams: true });

const reviewController = require('../controllers/review.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  createReviewSchema,
  listReviewsQuerySchema,
} = require('../validators/review.validator');

/**
 * @openapi
 * tags:
 *   name: Reviews
 *   description: Course reviews
 */

/**
 * @openapi
 * /api/courses/{id}/reviews:
 *   get:
 *     tags: [Reviews]
 *     summary: List reviews for a course (paginated)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *     responses:
 *       200: { description: Reviews list }
 *       404: { description: Course not found }
 */
router.get(
  '/',
  validate(listReviewsQuerySchema),
  reviewController.listReviewsForCourse
);

/**
 * @openapi
 * /api/courses/{id}/reviews:
 *   post:
 *     tags: [Reviews]
 *     security: [{ bearerAuth: [] }]
 *     summary: Create a review (only confirmed-enrolled students)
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
 *             required: [rating]
 *             properties:
 *               rating: { type: integer, minimum: 1, maximum: 5 }
 *               comment: { type: string, maxLength: 2000 }
 *     responses:
 *       201: { description: Review created }
 *       403: { description: Not enrolled (confirmed) in the course }
 *       409: { description: Already reviewed }
 */
router.post(
  '/',
  authenticate,
  validate(createReviewSchema),
  reviewController.createReview
);

module.exports = router;
