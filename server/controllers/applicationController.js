const mongoose = require('mongoose');
const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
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
} = require('../utils/queryHelpers');

const ALLOWED_SORT_FIELDS = ['createdAt', 'updatedAt', 'name', 'environment', 'status'];

/**
 * @desc    Get paginated list of applications with search, filtering, sorting, and live counts
 * @route   GET /api/applications
 * @access  Private
 */
const getApplications = asyncHandler(async (req, res) => {
  const { search, environment, status, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {
    ...buildOwnershipFilter(req.user, 'createdBy'),
  };

  if (environment && Application.ENVIRONMENTS.includes(environment)) {
    filter.environment = environment;
  }

  if (status && Application.APP_STATUSES.includes(status)) {
    filter.status = status;
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { name: regex },
      { identifier: regex },
      { description: regex },
      { owner: regex },
      { technologies: regex },
    ];
  }

  const safeSortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const safeSortDir = sortOrder === 'asc' ? 1 : -1;

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .sort({ [safeSortField]: safeSortDir })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email')
      .lean(),
    Application.countDocuments(filter),
  ]);

  // Enrich each application with deployment & open incident counts from MongoDB
  const appIds = applications.map((app) => app._id);
  let deploymentCountMap = {};
  let openIncidentCountMap = {};

  if (appIds.length > 0) {
    const [depCounts, incCounts] = await Promise.all([
      Deployment.aggregate([
        { $match: { application: { $in: appIds } } },
        { $group: { _id: '$application', count: { $sum: 1 } } },
      ]),
      Incident.aggregate([
        { $match: { application: { $in: appIds }, status: { $in: ['Open', 'Investigating'] } } },
        { $group: { _id: '$application', count: { $sum: 1 } } },
      ]),
    ]);

    deploymentCountMap = Object.fromEntries(depCounts.map((item) => [item._id.toString(), item.count]));
    openIncidentCountMap = Object.fromEntries(incCounts.map((item) => [item._id.toString(), item.count]));
  }

  const enriched = applications.map((app) => ({
    ...app,
    deploymentCount: deploymentCountMap[app._id.toString()] || 0,
    openIncidentCount: openIncidentCountMap[app._id.toString()] || 0,
  }));

  res.status(200).json({
    success: true,
    data: enriched,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

/**
 * @desc    Get single application details including deployments, incidents, and activity history
 * @route   GET /api/applications/:id
 * @access  Private
 */
const getApplicationById = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).populate('createdBy', 'name email');
  assertOwnership(application, req.user, 'createdBy');

  const [deployments, incidents] = await Promise.all([
    Deployment.find({ application: application._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('user', 'name email')
      .lean(),
    Incident.find({ application: application._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('deployment', 'version environment status')
      .lean(),
  ]);

  const relatedIds = [
    application._id,
    ...deployments.map((d) => d._id),
    ...incidents.map((i) => i._id),
  ];

  const activities = await Activity.find({
    resourceId: mongoose.trusted({ $in: relatedIds }),
  })
    .sort({ createdAt: -1 })
    .limit(30)
    .populate('user', 'name email')
    .lean();

  res.status(200).json({
    success: true,
    data: {
      application,
      deployments,
      incidents,
      activities,
    },
  });
});

/**
 * @desc    Create a new application
 * @route   POST /api/applications
 * @access  Private
 */
const createApplication = asyncHandler(async (req, res) => {
  const { name, description, repositoryUrl, technologies, environment, owner, status } = req.body;

  const existing = await Application.findOne({ createdBy: req.user._id, name: name.trim() });
  if (existing) {
    throw new ApiError(409, 'You already have an application with this name.');
  }

  const application = await Application.create({
    name,
    description,
    repositoryUrl,
    technologies,
    environment,
    owner,
    status: status || 'Active',
    createdBy: req.user._id,
  });

  await logActivity({
    userId: req.user._id,
    action: 'APPLICATION_CREATED',
    description: `Registered application "${application.name}" (${application.identifier}) in ${application.environment}.`,
    resourceType: 'Application',
    resourceId: application._id,
    metadata: { environment: application.environment, status: application.status },
  });

  res.status(201).json({
    success: true,
    message: 'Application created successfully',
    data: application,
  });
});

/**
 * @desc    Update an existing application
 * @route   PUT /api/applications/:id
 * @access  Private
 */
const updateApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  assertOwnership(application, req.user, 'createdBy');

  const { name, description, repositoryUrl, technologies, environment, owner, status } = req.body;

  if (name.trim() !== application.name) {
    const duplicate = await Application.findOne({
      createdBy: application.createdBy,
      name: name.trim(),
      _id: mongoose.trusted({ $ne: application._id }),
    });
    if (duplicate) {
      throw new ApiError(409, 'You already have another application with this name.');
    }
  }

  application.name = name;
  application.description = description;
  application.repositoryUrl = repositoryUrl;
  application.technologies = technologies;
  application.environment = environment;
  application.owner = owner;
  if (status) {
    application.status = status;
  }

  await application.save();

  await logActivity({
    userId: req.user._id,
    action: 'APPLICATION_UPDATED',
    description: `Updated application "${application.name}" (${application.identifier}).`,
    resourceType: 'Application',
    resourceId: application._id,
    metadata: { environment: application.environment, status: application.status },
  });

  res.status(200).json({
    success: true,
    message: 'Application updated successfully',
    data: application,
  });
});

/**
 * @desc    Delete an application and its associated deployments & incidents
 * @route   DELETE /api/applications/:id
 * @access  Private
 */
const deleteApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  assertOwnership(application, req.user, 'createdBy');

  const appName = application.name;
  const appIdentifier = application.identifier;
  const appId = application._id;

  await Promise.all([
    Deployment.deleteMany({ application: appId }),
    Incident.deleteMany({ application: appId }),
    application.deleteOne(),
  ]);

  await logActivity({
    userId: req.user._id,
    action: 'APPLICATION_DELETED',
    description: `Deleted application "${appName}" (${appIdentifier}) and its associated records.`,
    resourceType: 'Application',
    resourceId: appId,
  });

  res.status(200).json({
    success: true,
    message: 'Application deleted successfully',
  });
});

module.exports = {
  getApplications,
  getApplicationById,
  createApplication,
  updateApplication,
  deleteApplication,
};
