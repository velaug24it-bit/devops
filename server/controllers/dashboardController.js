const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');
const { buildOwnershipFilter } = require('../utils/queryHelpers');
const seedDemoDataForUser = require('../utils/seedDemoData');
const { ApiError } = require('../middleware/errorMiddleware');

/**
 * Generates an ordered list of YYYY-MM-DD strings for the last N days.
 */
function buildDateBuckets(days) {
  const buckets = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    buckets.push(d.toISOString().slice(0, 10));
  }
  return buckets;
}

/**
 * @desc    Get aggregated dashboard KPIs, chart datasets, and recent items
 * @route   GET /api/dashboard/stats
 * @access  Private
 */
const getDashboardStats = asyncHandler(async (req, res) => {
  const appOwnerFilter = buildOwnershipFilter(req.user, 'createdBy');
  const depOwnerFilter = buildOwnershipFilter(req.user, 'user');
  const incOwnerFilter = buildOwnershipFilter(req.user, 'createdBy');

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setUTCDate(fourteenDaysAgo.getUTCDate() - 13);
  fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

  const [
    totalApplications,
    deploymentStatusCounts,
    incidentStatusCounts,
    incidentSeverityCounts,
    environmentAgg,
    dailyDeploymentsAgg,
    recentDeployments,
    recentIncidents,
  ] = await Promise.all([
    Application.countDocuments(appOwnerFilter),
    Deployment.aggregate([
      { $match: depOwnerFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: incOwnerFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: incOwnerFilter },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([
      { $match: depOwnerFilter },
      {
        $group: {
          _id: '$environment',
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          running: { $sum: { $cond: [{ $eq: ['$status', 'Running'] }, 1, 0] } },
        },
      },
    ]),
    Deployment.aggregate([
      {
        $match: {
          ...depOwnerFilter,
          createdAt: { $gte: fourteenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Deployment.find(depOwnerFilter)
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('application', 'name identifier')
      .populate('user', 'name')
      .lean(),
    Incident.find(incOwnerFilter)
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('application', 'name identifier')
      .lean(),
  ]);

  const depMap = Object.fromEntries(deploymentStatusCounts.map((s) => [s._id, s.count]));
  const successfulDeployments = depMap.Successful || 0;
  const failedDeployments = depMap.Failed || 0;
  const runningDeployments = depMap.Running || 0;
  const pendingDeployments = depMap.Pending || 0;
  const rolledBackDeployments = depMap['Rolled Back'] || 0;
  const totalDeployments =
    successfulDeployments +
    failedDeployments +
    runningDeployments +
    pendingDeployments +
    rolledBackDeployments;

  const completedDeployments = successfulDeployments + failedDeployments + rolledBackDeployments;
  const deploymentSuccessRate =
    completedDeployments > 0
      ? Number(((successfulDeployments / completedDeployments) * 100).toFixed(1))
      : 0;

  const incStatusMap = Object.fromEntries(incidentStatusCounts.map((s) => [s._id, s.count]));
  const openIncidents = (incStatusMap.Open || 0) + (incStatusMap.Investigating || 0);
  const resolvedIncidents = (incStatusMap.Resolved || 0) + (incStatusMap.Closed || 0);

  // Fill 14-day deployment activity timeline cleanly
  const dailyMap = Object.fromEntries(dailyDeploymentsAgg.map((d) => [d._id, d]));
  const deploymentActivity = buildDateBuckets(14).map((date) => ({
    date,
    label: date.slice(5),
    total: dailyMap[date]?.total || 0,
    successful: dailyMap[date]?.successful || 0,
    failed: dailyMap[date]?.failed || 0,
  }));

  // Ensure all severities appear in consistent order
  const sevMap = Object.fromEntries(incidentSeverityCounts.map((s) => [s._id, s.count]));
  const incidentSeverity = Incident.INCIDENT_SEVERITIES.map((severity) => ({
    severity,
    count: sevMap[severity] || 0,
  }));

  // Ensure all 4 environments appear in consistent order
  const envMap = Object.fromEntries(environmentAgg.map((e) => [e._id, e]));
  const environmentDeployments = Deployment.DEPLOYMENT_ENVIRONMENTS.map((environment) => ({
    environment,
    total: envMap[environment]?.total || 0,
    successful: envMap[environment]?.successful || 0,
    failed: envMap[environment]?.failed || 0,
    running: envMap[environment]?.running || 0,
  }));

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalApplications,
        totalDeployments,
        successfulDeployments,
        failedDeployments,
        runningDeployments,
        pendingDeployments,
        rolledBackDeployments,
        openIncidents,
        resolvedIncidents,
        deploymentSuccessRate,
      },
      charts: {
        deploymentActivity,
        incidentSeverity,
        environmentDeployments,
      },
      recentDeployments,
      recentIncidents,
    },
  });
});

/**
 * @desc    Get latest activity timeline entries for dashboard
 * @route   GET /api/dashboard/recent-activities
 * @access  Private
 */
const getRecentActivities = asyncHandler(async (req, res) => {
  const filter = buildOwnershipFilter(req.user, 'user');
  const limit = Math.min(25, Math.max(1, parseInt(req.query.limit, 10) || 10));

  const activities = await Activity.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('user', 'name email')
    .lean();

  res.status(200).json({
    success: true,
    data: activities,
  });
});

/**
 * @desc    Populate sample applications, deployments, incidents, and activities for the logged-in user
 * @route   POST /api/dashboard/seed-demo
 * @access  Private
 */
const seedDemoData = asyncHandler(async (req, res) => {
  const result = await seedDemoDataForUser(req.user._id);
  if (!result.seeded) {
    throw new ApiError(409, 'Your workspace already contains applications. Sample data can only be loaded into an empty workspace.');
  }

  res.status(201).json({
    success: true,
    message: 'Sample DevOpsPulse dataset loaded successfully',
    data: result.counts,
  });
});

module.exports = {
  getDashboardStats,
  getRecentActivities,
  seedDemoData,
};
