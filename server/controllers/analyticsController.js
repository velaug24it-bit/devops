const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');
const { buildOwnershipFilter } = require('../utils/queryHelpers');

function parseDaysWindow(daysParam) {
  const parsed = parseInt(daysParam, 10);
  if ([7, 30, 90].includes(parsed)) {
    return parsed;
  }
  return 30;
}

function getWindowStart(days) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() - (days - 1));
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function buildDateRangeKeys(days) {
  const keys = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

/**
 * @desc    Get deployment analytics (success rate, trends, application breakdown)
 * @route   GET /api/analytics/deployments
 * @access  Private
 */
const getDeploymentAnalytics = asyncHandler(async (req, res) => {
  const days = parseDaysWindow(req.query.days);
  const windowStart = getWindowStart(days);
  const depOwnerFilter = buildOwnershipFilter(req.user, 'user');

  const matchStage = {
    ...depOwnerFilter,
    createdAt: { $gte: windowStart },
  };

  const [statusAgg, durationAgg, overTimeAgg, byApplicationAgg] = await Promise.all([
    Deployment.aggregate([
      { $match: matchStage },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Deployment.aggregate([
      {
        $match: {
          ...matchStage,
          startedAt: { $ne: null },
          completedAt: { $ne: null },
        },
      },
      {
        $project: {
          durationMs: { $subtract: ['$completedAt', '$startedAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgDurationMs: { $avg: '$durationMs' },
        },
      },
    ]),
    Deployment.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Deployment.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$application',
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: 'applications',
          localField: '_id',
          foreignField: '_id',
          as: 'appDoc',
        },
      },
      { $unwind: { path: '$appDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          applicationId: '$_id',
          name: { $ifNull: ['$appDoc.name', 'Deleted App'] },
          identifier: { $ifNull: ['$appDoc.identifier', 'N/A'] },
          total: 1,
          successful: 1,
          failed: 1,
          rolledBack: 1,
        },
      },
      { $sort: { total: -1 } },
    ]),
  ]);

  const statusMap = Object.fromEntries(statusAgg.map((s) => [s._id, s.count]));
  const successful = statusMap.Successful || 0;
  const failed = statusMap.Failed || 0;
  const running = statusMap.Running || 0;
  const pending = statusMap.Pending || 0;
  const rolledBack = statusMap['Rolled Back'] || 0;
  const total = successful + failed + running + pending + rolledBack;
  const completed = successful + failed + rolledBack;
  const successRate = completed > 0 ? Number(((successful / completed) * 100).toFixed(1)) : 0;
  const avgDurationSeconds =
    durationAgg[0]?.avgDurationMs != null
      ? Number((durationAgg[0].avgDurationMs / 1000).toFixed(1))
      : 0;

  const dailyMap = Object.fromEntries(overTimeAgg.map((d) => [d._id, d]));
  const overTime = buildDateRangeKeys(days).map((date) => ({
    date,
    label: date.slice(5),
    total: dailyMap[date]?.total || 0,
    successful: dailyMap[date]?.successful || 0,
    failed: dailyMap[date]?.failed || 0,
    rolledBack: dailyMap[date]?.rolledBack || 0,
  }));

  const byApplication = byApplicationAgg.map((item) => {
    const appCompleted = item.successful + item.failed + item.rolledBack;
    return {
      ...item,
      successRate: appCompleted > 0 ? Number(((item.successful / appCompleted) * 100).toFixed(1)) : 0,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      days,
      summary: {
        total,
        successful,
        failed,
        running,
        pending,
        rolledBack,
        successRate,
        avgDurationSeconds,
      },
      overTime,
      byApplication,
    },
  });
});

/**
 * @desc    Get incident analytics (severity distribution, resolution stats, trends)
 * @route   GET /api/analytics/incidents
 * @access  Private
 */
const getIncidentAnalytics = asyncHandler(async (req, res) => {
  const days = parseDaysWindow(req.query.days);
  const windowStart = getWindowStart(days);
  const incOwnerFilter = buildOwnershipFilter(req.user, 'createdBy');

  const matchStage = {
    ...incOwnerFilter,
    createdAt: { $gte: windowStart },
  };

  const [severityAgg, statusAgg, resolutionTimeAgg, reportedDailyAgg, resolvedDailyAgg] = await Promise.all([
    Incident.aggregate([
      { $match: matchStage },
      { $group: { _id: '$severity', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      { $match: matchStage },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Incident.aggregate([
      {
        $match: {
          ...matchStage,
          resolvedAt: { $ne: null },
        },
      },
      {
        $project: {
          resolutionMs: { $subtract: ['$resolvedAt', '$createdAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgResolutionMs: { $avg: '$resolutionMs' },
        },
      },
    ]),
    Incident.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      {
        $match: {
          ...incOwnerFilter,
          resolvedAt: { $gte: windowStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const sevMap = Object.fromEntries(severityAgg.map((s) => [s._id, s.count]));
  const statusMap = Object.fromEntries(statusAgg.map((s) => [s._id, s.count]));

  const open = statusMap.Open || 0;
  const investigating = statusMap.Investigating || 0;
  const resolved = statusMap.Resolved || 0;
  const closed = statusMap.Closed || 0;
  const total = open + investigating + resolved + closed;
  const resolutionRate = total > 0 ? Number((((resolved + closed) / total) * 100).toFixed(1)) : 0;
  const avgResolutionHours =
    resolutionTimeAgg[0]?.avgResolutionMs != null
      ? Number((resolutionTimeAgg[0].avgResolutionMs / (1000 * 60 * 60)).toFixed(2))
      : 0;

  const repMap = Object.fromEntries(reportedDailyAgg.map((d) => [d._id, d.count]));
  const resMap = Object.fromEntries(resolvedDailyAgg.map((d) => [d._id, d.count]));
  const overTime = buildDateRangeKeys(days).map((date) => ({
    date,
    label: date.slice(5),
    reported: repMap[date] || 0,
    resolved: resMap[date] || 0,
  }));

  res.status(200).json({
    success: true,
    data: {
      days,
      summary: {
        total,
        open,
        investigating,
        resolved,
        closed,
        resolutionRate,
        avgResolutionHours,
      },
      bySeverity: Incident.INCIDENT_SEVERITIES.map((severity) => ({
        severity,
        count: sevMap[severity] || 0,
      })),
      byStatus: Incident.INCIDENT_STATUSES.map((status) => ({
        status,
        count: statusMap[status] || 0,
      })),
      overTime,
    },
  });
});

/**
 * @desc    Get environment-wise deployment and application statistics
 * @route   GET /api/analytics/environments
 * @access  Private
 */
const getEnvironmentAnalytics = asyncHandler(async (req, res) => {
  const days = parseDaysWindow(req.query.days);
  const windowStart = getWindowStart(days);
  const depOwnerFilter = buildOwnershipFilter(req.user, 'user');
  const appOwnerFilter = buildOwnershipFilter(req.user, 'createdBy');

  const [envDeploymentsAgg, envAppsAgg] = await Promise.all([
    Deployment.aggregate([
      {
        $match: {
          ...depOwnerFilter,
          createdAt: { $gte: windowStart },
        },
      },
      {
        $group: {
          _id: '$environment',
          total: { $sum: 1 },
          successful: { $sum: { $cond: [{ $eq: ['$status', 'Successful'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          running: { $sum: { $cond: [{ $eq: ['$status', 'Running'] }, 1, 0] } },
          rolledBack: { $sum: { $cond: [{ $eq: ['$status', 'Rolled Back'] }, 1, 0] } },
        },
      },
    ]),
    Application.aggregate([
      { $match: appOwnerFilter },
      { $group: { _id: '$environment', applications: { $sum: 1 } } },
    ]),
  ]);

  const depMap = Object.fromEntries(envDeploymentsAgg.map((e) => [e._id, e]));
  const appMap = Object.fromEntries(envAppsAgg.map((e) => [e._id, e.applications]));

  const environments = Deployment.DEPLOYMENT_ENVIRONMENTS.map((environment) => {
    const entry = depMap[environment] || { total: 0, successful: 0, failed: 0, running: 0, rolledBack: 0 };
    const completed = entry.successful + entry.failed + entry.rolledBack;
    return {
      environment,
      applications: appMap[environment] || 0,
      total: entry.total,
      successful: entry.successful,
      failed: entry.failed,
      running: entry.running,
      rolledBack: entry.rolledBack,
      successRate: completed > 0 ? Number(((entry.successful / completed) * 100).toFixed(1)) : 0,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      days,
      environments,
    },
  });
});

module.exports = {
  getDeploymentAnalytics,
  getIncidentAnalytics,
  getEnvironmentAnalytics,
};
