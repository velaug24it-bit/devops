/**
 * Wraps async Express route handlers so rejected promises forward to errorMiddleware.
 * @param {Function} fn
 * @returns {Function}
 */
function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
