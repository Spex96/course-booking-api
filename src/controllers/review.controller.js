const reviewService = require('../services/review.service');
const { sendCreated, sendSuccess, buildPaginationMeta } = require('../utils/response');

async function createReview(req, res, next) {
  try {
    const review = await reviewService.createReview(
      req.params.id,
      req.user.id,
      req.body
    );
    return sendCreated(res, review);
  } catch (err) {
    return next(err);
  }
}

async function listReviewsForCourse(req, res, next) {
  try {
    const { items, total, page, limit } = await reviewService.listReviewsForCourse(
      req.params.id,
      req.query
    );
    return sendSuccess(res, items, buildPaginationMeta({ page, limit, total }));
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createReview,
  listReviewsForCourse,
};
