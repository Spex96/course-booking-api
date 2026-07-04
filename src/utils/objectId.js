const mongoose = require('mongoose');

/**
 * Convert a 24-char hex string into a mongoose ObjectId, throwing a
 * ValidationError if the format is invalid. Centralized so controllers don't
 * have to repeat the try/catch boilerplate.
 */
const { ValidationError } = require('./ApiError');

function toObjectId(value, field = 'id') {
  if (mongoose.isValidObjectId(value) && /^[a-fA-F0-9]{24}$/.test(value)) {
    return new mongoose.Types.ObjectId(value);
  }
  throw new ValidationError(`Invalid ${field}: must be a 24-char hex string`, {
    field,
    value,
  });
}

module.exports = {
  toObjectId,
};
