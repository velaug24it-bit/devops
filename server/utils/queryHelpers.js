const { ApiError } = require('../middleware/errorMiddleware');

/**
 * Escapes special RegExp characters in user-provided search strings.
 * @param {string} value
 * @returns {string}
 */
function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses pagination query parameters safely.
 * @param {Object} query
 */
function parsePagination(query = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

/**
 * Builds consistent pagination metadata.
 */
function buildPaginationMeta(total, page, limit) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Builds a MongoDB filter scoping records to the authenticated user unless admin.
 */
function buildOwnershipFilter(user, ownerField = 'createdBy') {
  if (user.role === 'admin') {
    return {};
  }
  return { [ownerField]: user._id };
}

/**
 * Verifies that the authenticated user owns the target document (or is an admin).
 */
function assertOwnership(doc, user, ownerField = 'createdBy') {
  if (!doc) {
    throw new ApiError(404, 'Resource not found.');
  }
  if (user.role === 'admin') {
    return;
  }
  const ownerId = doc[ownerField]?._id ? doc[ownerField]._id.toString() : doc[ownerField]?.toString();
  if (ownerId !== user._id.toString()) {
    throw new ApiError(403, 'You do not have permission to access this resource.');
  }
}

/**
 * Builds a MongoDB createdAt date range filter from startDate / endDate query strings.
 */
function buildDateRangeFilter(startDate, endDate) {
  const range = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      range.$gte = start;
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      // Include the entire end calendar day if date-only string
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
        end.setUTCHours(23, 59, 59, 999);
      }
      range.$lte = end;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

module.exports = {
  escapeRegex,
  parsePagination,
  buildPaginationMeta,
  buildOwnershipFilter,
  assertOwnership,
  buildDateRangeFilter,
};
