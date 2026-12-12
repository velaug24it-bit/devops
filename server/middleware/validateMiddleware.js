const { validationResult } = require('express-validator');
const { ApiError } = require('./errorMiddleware');

/**
 * Checks express-validator results and passes structured validation errors to errorHandler.
 */
function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const formattedErrors = result.array({ onlyFirstError: true }).map((err) => ({
      field: err.path || err.param,
      message: err.msg,
    }));
    return next(new ApiError(400, formattedErrors[0]?.message || 'Validation failed', formattedErrors));
  }
  return next();
}

module.exports = validateRequest;
