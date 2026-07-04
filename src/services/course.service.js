const mongoose = require('mongoose');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const { NotFoundError, ForbiddenError, ConflictError } = require('../utils/ApiError');

/**
 * List courses with pagination, filtering, sorting and full-text search.
 *
 * @param {object} opts
 * @param {number} opts.page     1-indexed page
 * @param {number} opts.limit    page size
 * @param {string} [opts.category]
 * @param {'true'|'false'} [opts.isActive]
 * @param {string}  [opts.sort]  mongoose sort string, e.g. '-createdAt'
 * @param {string}  [opts.search] title/description search
 * @param {number} [opts.minPrice]
 * @param {number} [opts.maxPrice]
 */
async function listCourses({
  page,
  limit,
  category,
  isActive,
  sort,
  search,
  minPrice,
  maxPrice,
}) {
  const filter = {};

  if (category) filter.category = category;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  if (search) {
    // Use $or with regex on title+description. A real app with more traffic
    // would use a proper text index ($text query), but the regex approach
    // works well for a portfolio-scale dataset and supports partial matches.
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(escaped, 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Course.find(filter).sort(sort).skip(skip).limit(limit).lean({ virtuals: true }),
    Course.countDocuments(filter),
  ]);

  return { items, total, page, limit };
}

async function getCourseById(id, { populateInstructor = true } = {}) {
  if (!mongoose.isValidObjectId(id)) return null;
  let q = Course.findById(id);
  if (populateInstructor) {
    q = q.populate({ path: 'instructorId', select: 'name email role' });
  }
  const course = await q.lean({ virtuals: true });
  return course;
}

async function createCourse(payload, instructorId) {
  // The instructorId from req.user (JWT) overrides anything in the body —
  // an instructor can't create a course "on behalf of" someone else.
  const course = await Course.create({ ...payload, instructorId });
  return course.toJSON();
}

/**
 * Update a course. Authorization (owner or admin) is enforced here, not in the
 * controller, so the rule is reusable.
 */
async function updateCourse(courseId, userId, userRole, updates) {
  const course = await Course.findById(courseId);
  if (!course) throw new NotFoundError('Course', courseId);

  if (userRole !== 'admin' && course.instructorId.toString() !== userId) {
    throw new ForbiddenError('You can only update courses you own');
  }

  // Don't allow enrolledCount to be bumped arbitrarily via the update endpoint.
  delete updates.enrolledCount;
  delete updates.instructorId;

  Object.assign(course, updates);
  await course.save();
  return course.toJSON();
}

async function deleteCourse(courseId, userId, userRole) {
  const course = await Course.findById(courseId);
  if (!course) throw new NotFoundError('Course', courseId);

  if (userRole !== 'admin' && course.instructorId.toString() !== userId) {
    throw new ForbiddenError('You can only delete courses you own');
  }

  // Cascade: cancel any active enrollments. We don't hard-delete them so
  // historical reporting still works, but they no longer count as active.
  await Enrollment.updateMany(
    { courseId, status: { $in: ['pending', 'confirmed'] } },
    { status: 'cancelled' }
  );

  await course.deleteOne();
  return { success: true };
}

module.exports = {
  listCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
