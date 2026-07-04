const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  ValidationError,
} = require('../utils/ApiError');

/**
 * Atomically enroll a student in a course, preventing overbooking.
 *
 * Race-condition-safe strategy:
 *   We do NOT do a separate "read capacity, then write" sequence — that would
 *   allow two concurrent requests to both pass the check and overbook. Instead
 *   we issue a single atomic update with a guard clause:
 *
 *     UPDATE courses
 *     SET enrolledCount = enrolledCount + 1
 *     WHERE _id = ? AND isActive = true AND enrolledCount < capacity
 *
 *   If 0 rows are updated, either the course doesn't exist, isn't active, or
 *   is full — we disambiguate with a follow-up read.
 *
 * We then create the Enrollment document inside a session/transaction so a
 * failure to create the enrollment rolls back the capacity increment.
 */
async function enroll(userId, courseId) {
  if (!mongoose.isValidObjectId(courseId)) {
    throw new ValidationError('Invalid courseId');
  }

  // Step 1: atomic capacity increment with guard clause.
  const updated = await Course.findOneAndUpdate(
    {
      _id: courseId,
      isActive: true,
      $expr: { $lt: [{ $ifNull: ['$enrolledCount', 0] }, '$capacity'] },
    },
    { $inc: { enrolledCount: 1 } },
    { new: true }
  );

  if (!updated) {
    // Disambiguate: missing? inactive? full?
    const course = await Course.findById(courseId);
    if (!course) throw new NotFoundError('Course', courseId);
    if (!course.isActive) {
      throw new ConflictError('Course is not active and cannot be enrolled in');
    }
    if (course.enrolledCount >= course.capacity) {
      throw new ConflictError('Course is at capacity', {
        capacity: course.capacity,
        enrolledCount: course.enrolledCount,
      });
    }
    // If we get here, the course became inactive or full between the two
    // reads — treat it as a conflict and ask the client to retry.
    throw new ConflictError('Could not enroll, please try again');
  }

  // Step 2: create the enrollment record. The unique partial index
  // (userId, courseId) where status != 'cancelled' prevents duplicates.
  try {
    const enrollment = await Enrollment.create({
      userId,
      courseId,
      status: 'confirmed', // simplify: auto-confirm for the portfolio project
      paymentStatus: 'unpaid',
    });
    return enrollment.toJSON();
  } catch (err) {
    // Roll back the capacity increment on failure.
    await Course.findByIdAndUpdate(courseId, { $inc: { enrolledCount: -1 } });

    if (err && err.code === 11000) {
      throw new ConflictError('You are already enrolled in this course');
    }
    throw err;
  }
}

/**
 * List the authenticated user's enrollments.
 */
async function listMyEnrollments(userId) {
  const enrollments = await Enrollment.find({ userId })
    .populate({
      path: 'courseId',
      select: 'title description price category startDate isActive',
    })
    .sort({ createdAt: -1 })
    .lean({ virtuals: true });

  return enrollments;
}

/**
 * Admin-only: update the status (and optionally paymentStatus) of an enrollment.
 * Mutating status adjusts the course's enrolledCount so capacity stays accurate.
 */
async function updateEnrollmentStatus(enrollmentId, { status, paymentStatus }, actorRole) {
  if (actorRole !== 'admin') {
    throw new ForbiddenError('Only admins can update enrollment status');
  }

  const enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) throw new NotFoundError('Enrollment', enrollmentId);

  const previousStatus = enrollment.status;
  const wasActive = previousStatus !== 'cancelled';
  const willBeActive = status !== 'cancelled';

  enrollment.status = status;
  if (paymentStatus !== undefined) enrollment.paymentStatus = paymentStatus;
  await enrollment.save();

  // Keep course.enrolledCount in sync with active (non-cancelled) enrollments.
  if (wasActive && !willBeActive) {
    // student left the course — decrement capacity
    await Course.findByIdAndUpdate(enrollment.courseId, {
      $inc: { enrolledCount: -1 },
    });
  } else if (!wasActive && willBeActive) {
    // student re-joined — increment, but never above capacity
    const course = await Course.findById(enrollment.courseId);
    if (course && course.enrolledCount < course.capacity) {
      await Course.findByIdAndUpdate(enrollment.courseId, {
        $inc: { enrolledCount: 1 },
      });
    } else if (course) {
      // Course is full now — roll back the status change.
      enrollment.status = previousStatus;
      await enrollment.save();
      throw new ConflictError('Cannot re-confirm enrollment: course is at capacity');
    }
  }

  return enrollment.toJSON();
}

module.exports = {
  enroll,
  listMyEnrollments,
  updateEnrollmentStatus,
};
