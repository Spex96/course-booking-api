/**
 * Unified response envelope. Every successful response uses this shape so
 * clients can rely on a single parsing strategy:
 *
 *   { success: true, data: <payload>, meta?: {...} }
 *
 * Errors are formatted by the centralized error middleware into:
 *   { success: false, error: { code, message, details? } }
 */

/**
 * Send a success response with optional pagination/shape metadata.
 * @param {object} res          Express response
 * @param {*}        data         Payload
 * @param {object} [meta]        Optional metadata (e.g. pagination)
 * @param {number} [status=200]  HTTP status code
 */
function sendSuccess(res, data, meta, status = 200) {
  return res.status(status).json({
    success: true,
    data,
    ...(meta ? { meta } : {}),
  });
}

/**
 * Send a 201 Created response.
 */
function sendCreated(res, data, meta) {
  return sendSuccess(res, data, meta, 201);
}

/**
 * Build a pagination metadata block from a query and a total count.
 */
function buildPaginationMeta({ page, limit, total }) {
  const totalPages = Math.ceil(total / limit) || 0;
  return {
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

module.exports = {
  sendSuccess,
  sendCreated,
  buildPaginationMeta,
};
