const enrollmentService = require('../services/enrollment.service');
const { sendCreated, sendSuccess, buildPaginationMeta } = require('../utils/response');

async function createEnrollment(req, res, next) {
  try {
    const enrollment = await enrollmentService.enroll(req.user.id, req.body.courseId);
    return sendCreated(res, enrollment);
  } catch (err) {
    return next(err);
  }
}

async function listMyEnrollments(req, res, next) {
  try {
    const items = await enrollmentService.listMyEnrollments(req.user.id);
    return sendSuccess(res, items, buildPaginationMeta({
      page: 1,
      limit: items.length,
      total: items.length,
    }));
  } catch (err) {
    return next(err);
  }
}

async function updateEnrollmentStatus(req, res, next) {
  try {
    const enrollment = await enrollmentService.updateEnrollmentStatus(
      req.params.id,
      req.body,
      req.user.role
    );
    return sendSuccess(res, enrollment);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createEnrollment,
  listMyEnrollments,
  updateEnrollmentStatus,
};
