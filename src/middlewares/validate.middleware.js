const { ValidationError } = require('../utils/ApiError');

/**
 * Validate `req.body`, `req.query`, and/or `req.params` against a Zod schema.
 * The schema may include any subset of { body, query, params }.
 *
 * On success the parsed (and coerced / defaulted) values are written back onto
 * the request, so handlers downstream get clean, typed inputs.
 *
 * @param {import('zod').ZodObject} schema
 */
function validate(schema) {
  return function validateMiddleware(req, _res, next) {
    const result = schema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    if (!result.success) {
      // Flatten Zod issues into a clean { field, message } array.
      const details = result.error.issues.map((issue) => ({
        path: issue.path
          // strip the leading 'body'/'query'/'params' segment for cleanliness
          .filter((seg) => seg !== 'body' && seg !== 'query' && seg !== 'params')
          .join('.') || '_',
        message: issue.message,
      }));
      return next(new ValidationError('Request validation failed', details));
    }

    // Write parsed values back so handlers see coerced/typed inputs.
    if (result.data.body) req.body = result.data.body;
    if (result.data.query) req.query = result.data.query;
    if (result.data.params) req.params = result.data.params;

    return next();
  };
}

module.exports = { validate };
