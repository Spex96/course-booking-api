const mongoose = require('mongoose');
const Review = require('../models/Review');
const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const { NotFoundError, ConflictError, ForbiddenError } = require('../utils/ApiError');

/**
 * Create a review. Authorization rule: only students with a CONFIRMED
 * enrollment in the course can review it. We also enforce "one review per
 * user per course" at the DB level via a unique compound index.
 */
async function createReview(courseId, userId, { rating, comment }) {
  if (!mongoose.isValidObjectId(courseId)) {
    throw new NotFoundError('Course', courseId);
  }

  const course = await Course.findById(courseId);
  if (!course) throw new NotFoundError('Course', courseId);

  // Authorization: must have a confirmed enrollment.
  const enrollment = await Enrollment.findOne({
    userId,
    courseId,
    status: 'confirmed',
  });
  if (!enrollment) {
    throw new ForbiddenError(
      'You can only review courses you are confirmed-enrolled in'
    );
  }

  try {
    const review = await Review.create({
      userId,
      courseId,
      rating,
      comment: comment || '',
    });
    return review.toJSON();
  } catch (err) {
    if (err && err.code === 11000) {
      throw new ConflictError('You have already reviewed this course');
    }
    throw err;
  }
}

/**
 * List reviews for a course with pagination.
 * Sorted by newest first; populates the reviewer's name so the client doesn't
 * need a second round-trip.
 */
async function listReviewsForCourse(courseId, { page, limit }) {
  if (!mongoose.isValidObjectId(courseId)) {
    throw new NotFoundError('Course', courseId);
  }

  const courseExists = await Course.exists({ _id: courseId });
  if (!courseExists) throw new NotFoundError('Course', courseId);

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Review.find({ courseId })
      .populate({ path: 'userId', select: 'name' })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean({ virtuals: true }),
    Review.countDocuments({ courseId }),
  ]);

  return { items, total, page, limit };
}

module.exports = {
  createReview,
  listReviewsForCourse,
};
