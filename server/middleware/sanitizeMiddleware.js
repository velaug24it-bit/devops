/**
 * Recursively strips keys starting with '$' or containing '.' to mitigate MongoDB operator injection.
 * Mutates plain objects/arrays in place to remain compatible with Express req.query getters.
 */
function sanitizeObject(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      sanitizeObject(value[i]);
    }
    return value;
  }

  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete value[key];
      } else {
        sanitizeObject(value[key]);
      }
    }
  }

  return value;
}

function sanitizeMiddleware(req, res, next) {
  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  if (req.params) sanitizeObject(req.params);
  next();
}

module.exports = sanitizeMiddleware;
