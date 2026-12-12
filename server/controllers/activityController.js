const mongoose = require('mongoose');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');
const {
  escapeRegex,
  parsePagination,
  buildPaginationMeta,
  buildOwnershipFilter,
  buildDateRangeFilter,
} = require('../utils/queryHelpers');

/**
 * @desc    Get paginated chronological activity logs with filters
 * @route   GET /api/activities
 * @access  Private
 */
const getActivities = asyncHandler(async (req, res) => {
  const { search, resourceType, action, startDate, endDate } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {
    ...buildOwnershipFilter(req.user, 'user'),
  };

  if (resourceType && Activity.RESOURCE_TYPES.includes(resourceType)) {
    filter.resourceType = resourceType;
  }

  if (action && action.trim()) {
    filter.action = action.trim();
  }

  const dateRange = buildDateRangeFilter(startDate, endDate);
  if (dateRange) {
    filter.createdAt = mongoose.trusted(dateRange);
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ description: regex }, { action: regex }];
  }

  const [activities, total] = await Promise.all([
    Activity.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name email')
      .lean(),
    Activity.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: activities,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

module.exports = {
  getActivities,
};
