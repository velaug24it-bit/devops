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
  buildDateRangeFilter,
} = require('../utils/queryHelpers');

const ALLOWED_SORT_FIELDS = ['createdAt', 'updatedAt', 'resolvedAt', 'severity', 'status'];

const INCIDENT_TRANSITIONS = {
  Open: ['Investigating', 'Resolved', 'Closed'],
  Investigating: ['Open', 'Resolved', 'Closed'],
  Resolved: ['Closed', 'Open'],
  Closed: ['Open'],
};

/**
 * @desc    Get paginated incidents with search, filtering, and sorting
 * @route   GET /api/incidents
 * @access  Private
 */
const getIncidents = asyncHandler(async (req, res) => {
  const {
    search,
    severity,
    status,
    application,
    startDate,
    endDate,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;
  const { page, limit, skip } = parsePagination(req.query);

  const filter = {
    ...buildOwnershipFilter(req.user, 'createdBy'),
  };

  if (severity && Incident.INCIDENT_SEVERITIES.includes(severity)) {
    filter.severity = severity;
  }

  if (status && Incident.INCIDENT_STATUSES.includes(status)) {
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
      { incidentId: regex },
      { title: regex },
      { description: regex },
      { assignedTo: regex },
      { application: mongoose.trusted({ $in: matchingApps.map((a) => a._id) }) },
    ];
  }

  const safeSortField = ALLOWED_SORT_FIELDS.includes(sortBy) ? sortBy : 'createdAt';
  const safeSortDir = sortOrder === 'asc' ? 1 : -1;

  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ [safeSortField]: safeSortDir })
      .skip(skip)
      .limit(limit)
      .populate('application', 'name identifier environment')
      .populate('deployment', 'version environment status')
      .populate('createdBy', 'name email')
      .lean(),
    Incident.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: incidents,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

/**
 * @desc    Get single incident details with activity history
 * @route   GET /api/incidents/:id
 * @access  Private
 */
const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate('application', 'name identifier environment owner')
    .populate('deployment', 'version environment branch commitId status')
    .populate('createdBy', 'name email');

  assertOwnership(incident, req.user, 'createdBy');

  const activities = await Activity.find({
    resourceType: 'Incident',
    resourceId: incident._id,
  })
    .sort({ createdAt: -1 })
    .populate('user', 'name email')
    .lean();

  res.status(200).json({
    success: true,
    data: {
      incident,
      activities,
    },
  });
});

/**
 * @desc    Report a new incident
 * @route   POST /api/incidents
 * @access  Private
 */
const createIncident = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    application: applicationId,
    deployment: deploymentId,
    severity,
    assignedTo,
    status,
    resolutionNotes,
  } = req.body;

  const appDoc = await Application.findById(applicationId);
  assertOwnership(appDoc, req.user, 'createdBy');

  let validatedDeploymentId = null;
  if (deploymentId) {
    const depDoc = await Deployment.findById(deploymentId);
    assertOwnership(depDoc, req.user, 'user');
    if (depDoc.application.toString() !== appDoc._id.toString()) {
      throw new ApiError(400, 'Selected deployment does not belong to the selected application.');
    }
    validatedDeploymentId = depDoc._id;
  }

  const initialStatus = status || 'Open';
  const trimmedNotes = (resolutionNotes || '').trim();
  if ((initialStatus === 'Resolved' || initialStatus === 'Closed') && !trimmedNotes) {
    throw new ApiError(400, 'Resolution notes are required when creating a resolved or closed incident.');
  }

  const assignee = assignedTo && assignedTo.trim() ? assignedTo.trim() : 'Unassigned';

  const incident = await Incident.create({
    title,
    description,
    application: appDoc._id,
    deployment: validatedDeploymentId,
    severity,
    assignedTo: assignee,
    status: initialStatus,
    resolutionNotes: trimmedNotes,
    resolvedAt: initialStatus === 'Resolved' || initialStatus === 'Closed' ? new Date() : null,
    createdBy: req.user._id,
  });

  await logActivity({
    userId: req.user._id,
    action: 'INCIDENT_REPORTED',
    description: `Reported ${incident.severity} incident ${incident.incidentId}: "${incident.title}" for "${appDoc.name}".`,
    resourceType: 'Incident',
    resourceId: incident._id,
    metadata: { severity: incident.severity, status: incident.status },
  });

  if (assignee !== 'Unassigned') {
    await logActivity({
      userId: req.user._id,
      action: 'INCIDENT_ASSIGNED',
      description: `Assigned incident ${incident.incidentId} to ${assignee}.`,
      resourceType: 'Incident',
      resourceId: incident._id,
      metadata: { assignedTo: assignee },
    });
  }

  const populated = await Incident.findById(incident._id)
    .populate('application', 'name identifier environment')
    .populate('deployment', 'version environment status')
    .populate('createdBy', 'name email');

  res.status(201).json({
    success: true,
    message: 'Incident reported successfully',
    data: populated,
  });
});

/**
 * @desc    Update incident details or assignment
 * @route   PUT /api/incidents/:id
 * @access  Private
 */
const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  assertOwnership(incident, req.user, 'createdBy');

  const { title, description, severity, assignedTo, deployment, resolutionNotes } = req.body;
  const previousAssignee = incident.assignedTo;

  if (typeof title === 'string') incident.title = title;
  if (typeof description === 'string') incident.description = description;
  if (typeof severity === 'string') incident.severity = severity;
  if (typeof resolutionNotes === 'string') incident.resolutionNotes = resolutionNotes.trim();

  if (deployment !== undefined) {
    if (!deployment) {
      incident.deployment = null;
    } else {
      const depDoc = await Deployment.findById(deployment);
      assertOwnership(depDoc, req.user, 'user');
      if (depDoc.application.toString() !== incident.application.toString()) {
        throw new ApiError(400, 'Selected deployment does not belong to this incident application.');
      }
      incident.deployment = depDoc._id;
    }
  }

  if (typeof assignedTo === 'string') {
    incident.assignedTo = assignedTo.trim() || 'Unassigned';
  }

  await incident.save();

  if (typeof assignedTo === 'string' && incident.assignedTo !== previousAssignee) {
    await logActivity({
      userId: req.user._id,
      action: 'INCIDENT_ASSIGNED',
      description: `Assigned incident ${incident.incidentId} to ${incident.assignedTo}.`,
      resourceType: 'Incident',
      resourceId: incident._id,
      metadata: { previousAssignee, assignedTo: incident.assignedTo },
    });
  } else {
    await logActivity({
      userId: req.user._id,
      action: 'INCIDENT_UPDATED',
      description: `Updated details for incident ${incident.incidentId}.`,
      resourceType: 'Incident',
      resourceId: incident._id,
    });
  }

  const populated = await Incident.findById(incident._id)
    .populate('application', 'name identifier environment')
    .populate('deployment', 'version environment status')
    .populate('createdBy', 'name email');

  res.status(200).json({
    success: true,
    message: 'Incident updated successfully',
    data: populated,
  });
});

/**
 * @desc    Update incident status (requires resolution notes when resolving)
 * @route   PATCH /api/incidents/:id/status
 * @access  Private
 */
const updateIncidentStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, resolutionNotes } = req.body;

  const incident = await Incident.findById(req.params.id).populate('application', 'name');
  assertOwnership(incident, req.user, 'createdBy');

  const currentStatus = incident.status;
  if (currentStatus === nextStatus) {
    throw new ApiError(400, `Incident is already "${currentStatus}".`);
  }

  const allowedNext = INCIDENT_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new ApiError(
      400,
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`
    );
  }

  const incomingNotes = typeof resolutionNotes === 'string' ? resolutionNotes.trim() : '';
  const effectiveNotes = incomingNotes || incident.resolutionNotes;

  if (nextStatus === 'Resolved' && !effectiveNotes) {
    throw new ApiError(400, 'Resolution notes are required when resolving an incident.');
  }

  if (nextStatus === 'Closed' && !effectiveNotes) {
    throw new ApiError(400, 'Resolution notes are required before closing an incident.');
  }

  incident.status = nextStatus;
  if (incomingNotes) {
    incident.resolutionNotes = incomingNotes;
  }

  if (nextStatus === 'Resolved') {
    incident.resolvedAt = new Date();
  } else if (nextStatus === 'Open') {
    incident.resolvedAt = null;
  } else if (nextStatus === 'Closed' && !incident.resolvedAt) {
    incident.resolvedAt = new Date();
  }

  await incident.save();

  const isResolved = nextStatus === 'Resolved';
  await logActivity({
    userId: req.user._id,
    action: isResolved ? 'INCIDENT_RESOLVED' : 'INCIDENT_STATUS_UPDATED',
    description: isResolved
      ? `Resolved incident ${incident.incidentId} ("${incident.title}").`
      : `Changed incident ${incident.incidentId} status from ${currentStatus} to ${nextStatus}.`,
    resourceType: 'Incident',
    resourceId: incident._id,
    metadata: {
      previousStatus: currentStatus,
      newStatus: nextStatus,
      resolutionNotes: isResolved ? incident.resolutionNotes : undefined,
    },
  });

  const populated = await Incident.findById(incident._id)
    .populate('application', 'name identifier environment')
    .populate('deployment', 'version environment status')
    .populate('createdBy', 'name email');

  res.status(200).json({
    success: true,
    message: `Incident status updated to ${nextStatus}`,
    data: populated,
  });
});

module.exports = {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  updateIncidentStatus,
};
