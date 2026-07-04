const courseService = require('../services/course.service');
const { sendSuccess, sendCreated, buildPaginationMeta } = require('../utils/response');
const env = require('../config/env');

async function listCourses(req, res, next) {
  try {
    const { items, total, page, limit } = await courseService.listCourses(req.query);
    const meta = buildPaginationMeta({ page, limit, total });
    return sendSuccess(res, items, meta);
  } catch (err) {
    return next(err);
  }
}

async function getCourse(req, res, next) {
  try {
    const course = await courseService.getCourseById(req.params.id);
    if (!course) {
      const { NotFoundError } = require('../utils/ApiError');
      throw new NotFoundError('Course', req.params.id);
    }
    return sendSuccess(res, course);
  } catch (err) {
    return next(err);
  }
}

async function createCourse(req, res, next) {
  try {
    const course = await courseService.createCourse(req.body, req.user.id);
    return sendCreated(res, course);
  } catch (err) {
    return next(err);
  }
}

async function updateCourse(req, res, next) {
  try {
    const course = await courseService.updateCourse(
      req.params.id,
      req.user.id,
      req.user.role,
      req.body
    );
    return sendSuccess(res, course);
  } catch (err) {
    return next(err);
  }
}

async function deleteCourse(req, res, next) {
  try {
    const result = await courseService.deleteCourse(
      req.params.id,
      req.user.id,
      req.user.role
    );
    return sendSuccess(res, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCourses,
  getCourse,
  createCourse,
  updateCourse,
  deleteCourse,
};
