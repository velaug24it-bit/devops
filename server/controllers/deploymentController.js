const mongoose = require('mongoose');
const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');
const logActivity = require('../utils/activityLogger');
const { ApiError } = require('../middleware/errorMiddleware');
const {
  escapeRegex,
  parsePagination,
  buildPaginationMeta,
  buildOwnershipFilter,
  assertOwnership,
  buildDateRangeFilter,
} = require('../utils/queryHelpers');

const ALLOWED_SORT_FIELDS = ['createdAt', 'startedAt', 'completedAt', 'version', 'status'];

const STATUS_ACTIVITY_MAP = {
  Running: {
    action: 'DEPLOYMENT_STARTED',
    verb: 'Started simulated deployment',
  },
  Successful: {
    action: 'DEPLOYMENT_SUCCESSFUL',
    verb: 'Marked deployment successful',
  },
  Failed: {
    action: 'DEPLOYMENT_FAILED',
    verb: 'Marked deployment failed',
  },
  'Rolled Back': {
    action: 'DEPLOYMENT_ROLLED_BACK',
    verb: 'Rolled back deployment',
  },
};

/**
 * @desc    Get paginated deployments with search, multi-filters, and sorting
 * @route   GET /api/deployments
 * @access  Private
 */
const getDeployments = asyncHandler(async (req, res) => {
  const {
    search,
    environment,
    application,
    status,
    startDate,
    endDate,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {
    ...buildOwnershipFilter(req.user, 'user'),
  };

  if (environment && Deployment.DEPLOYMENT_ENVIRONMENTS.includes(environment)) {
    filter.environment = environment;
  }

  if (status && Deployment.DEPLOYMENT_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (application) {
    filter.application = application;
  }

  const dateRange = buildDateRangeFilter(startDate, endDate);
  if (dateRange) {
    filter.createdAt = mongoose.trusted(dateRange);
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const matchingApps = await Application.find({
      ...buildOwnershipFilter(req.user, 'createdBy'),
      name: regex,
    }).select('_id');

    filter.$or = [
      { version: regex },
      { branch: regex },
      { commitId: regex },
      { notes: regex },
      { application: mongoose.trusted({ $in: matchingApps.map((a) => a._id) }) },
    ];
  }

  const safeSortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const safeSortDir = sortOrder === 'asc' ? 1 : -1;

  const [deployments, total] = await Promise.all([
    Deployment.find(filter)
      .sort({ [safeSortField]: safeSortDir })
      .skip(skip)
      .limit(limit)
      .populate('application', 'name identifier environment status')
      .populate('user', 'name email')
      .lean(),
    Deployment.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: deployments,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

/**
 * @desc    Get a single deployment by ID with activity history
 * @route   GET /api/deployments/:id
 * @access  Private
 */
const getDeploymentById = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findById(req.params.id)
    .populate('application', 'name identifier environment status')
    .populate('user', 'name email');

  assertOwnership(deployment, req.user, 'user');

  const activities = await Activity.find({
    resourceType: 'Deployment',
    resourceId: deployment._id,
  })
    .sort({ createdAt: -1 })
    .populate('user', 'name email')
    .lean();

  res.status(200).json({
    success: true,
    data: {
      deployment,
      activities,
    },
  });
});

/**
 * @desc    Create a new simulated deployment (starts in Pending status)
 * @route   POST /api/deployments
 * @access  Private
 */
const createDeployment = asyncHandler(async (req, res) => {
  const { application: applicationId, version, environment, branch, commitId, notes } = req.body;

  const appDoc = await Application.findById(applicationId);
  assertOwnership(appDoc, req.user, 'createdBy');

  const deployment = await Deployment.create({
    application: appDoc._id,
    user: req.user._id,
    version,
    environment,
    branch,
    commitId,
    notes: notes || '',
    status: 'Pending',
  });

  await logActivity({
    userId: req.user._id,
    action: 'DEPLOYMENT_CREATED',
    description: `Created simulated deployment ${deployment.version} for "${appDoc.name}" (${deployment.environment}).`,
    resourceType: 'Deployment',
    resourceId: deployment._id,
    metadata: {
      applicationId: appDoc._id,
      version: deployment.version,
      environment: deployment.environment,
      status: deployment.status,
    },
  });

  const populated = await Deployment.findById(deployment._id)
    .populate('application', 'name identifier environment status')
    .populate('user', 'name email');

  res.status(201).json({
    success: true,
    message: 'Simulated deployment created in Pending state',
    data: populated,
  });
});

/**
 * @desc    Transition deployment status through validated simulation workflow
 * @route   PATCH /api/deployments/:id/status
 * @access  Private
 */
const updateDeploymentStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, notes } = req.body;

  const deployment = await Deployment.findById(req.params.id).populate('application', 'name identifier');
  assertOwnership(deployment, req.user, 'user');

  const currentStatus = deployment.status;
  if (currentStatus === nextStatus) {
    throw new ApiError(400, `Deployment is already in "${currentStatus}" status.`);
  }

  const allowedNext = Deployment.ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid status transition from "${currentStatus}" to "${nextStatus}". Allowed: ${
        allowedNext.length > 0 ? allowedNext.join(', ') : 'none (terminal state)'
      }.`
    );
  }

  deployment.status = nextStatus;
  if (typeof notes === 'string' && notes.trim()) {
    deployment.notes = notes.trim();
  }

  if (nextStatus === 'Running') {
    deployment.startedAt = new Date();
  } else if (nextStatus === 'Successful' || nextStatus === 'Failed') {
    if (!deployment.startedAt) {
      deployment.startedAt = new Date();
    }
    deployment.completedAt = new Date();
  }

  await deployment.save();

  const activityMeta = STATUS_ACTIVITY_MAP[nextStatus];
  if (activityMeta) {
    const appName = deployment.application?.name || 'Application';
    await logActivity({
      userId: req.user._id,
      action: activityMeta.action,
      description: `${activityMeta.verb} ${deployment.version} for "${appName}" (${deployment.environment}).`,
      resourceType: 'Deployment',
      resourceId: deployment._id,
      metadata: {
        previousStatus: currentStatus,
        newStatus: nextStatus,
        version: deployment.version,
        environment: deployment.environment,
      },
    });
  }

  const populated = await Deployment.findById(deployment._id)
    .populate('application', 'name identifier environment status')
    .populate('user', 'name email');

  res.status(200).json({
    success: true,
    message: `Deployment status updated to ${nextStatus}`,
    data: populated,
  });
});

/**
 * @desc    Delete a deployment when permitted (cannot delete Running deployments)
 * @route   DELETE /api/deployments/:id
 * @access  Private
 */
const deleteDeployment = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findById(req.params.id).populate('application', 'name');
  assertOwnership(deployment, req.user, 'user');

  if (deployment.status === 'Running') {
    throw new ApiError(400, 'Cannot delete a deployment that is currently Running. Complete or fail it first.');
  }

  const depId = deployment._id;
  const version = deployment.version;
  const appName = deployment.application?.name || 'Application';

  await deployment.deleteOne();

  await logActivity({
    userId: req.user._id,
    action: 'DEPLOYMENT_DELETED',
    description: `Deleted deployment record ${version} for "${appName}".`,
    resourceType: 'Deployment',
    resourceId: depId,
  });

  res.status(200).json({
    success: true,
    message: 'Deployment deleted successfully',
  });
});

module.exports = {
  getDeployments,
  getDeploymentById,
  createDeployment,
  updateDeploymentStatus,
  deleteDeployment,
};
