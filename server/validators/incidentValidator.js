const { body, param } = require('express-validator');
const Incident = require('../models/Incident');

const mongoIdParam = [
  param('id').isMongoId().withMessage('Invalid incident ID format'),
];

const createIncidentValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Incident title is required')
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('application')
    .notEmpty()
    .withMessage('Related application is required')
    .isMongoId()
    .withMessage('Invalid application ID'),
  body('deployment')
    .optional({ nullable: true, checkFalsy: true })
    .isMongoId()
    .withMessage('Invalid deployment ID'),
  body('severity')
    .trim()
    .isIn(Incident.INCIDENT_SEVERITIES)
    .withMessage(`Severity must be one of: ${Incident.INCIDENT_SEVERITIES.join(', ')}`),
  body('assignedTo')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Assignee name cannot exceed 100 characters'),
  body('status')
    .optional()
    .trim()
    .isIn(Incident.INCIDENT_STATUSES)
    .withMessage(`Status must be one of: ${Incident.INCIDENT_STATUSES.join(', ')}`),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters'),
];

const updateIncidentValidator = [
  ...mongoIdParam,
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Incident title must be between 3 and 150 characters'),
  body('description')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Description cannot be empty')
    .isLength({ max: 2000 })
    .withMessage('Description cannot exceed 2000 characters'),
  body('severity')
    .optional()
    .trim()
    .isIn(Incident.INCIDENT_SEVERITIES)
    .withMessage(`Severity must be one of: ${Incident.INCIDENT_SEVERITIES.join(', ')}`),
  body('assignedTo')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Assignee name cannot exceed 100 characters'),
  body('deployment')
    .optional({ nullable: true, checkFalsy: true })
    .isMongoId()
    .withMessage('Invalid deployment ID'),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters'),
];

const updateIncidentStatusValidator = [
  ...mongoIdParam,
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Status is required')
    .isIn(Incident.INCIDENT_STATUSES)
    .withMessage(`Status must be one of: ${Incident.INCIDENT_STATUSES.join(', ')}`),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters'),
];

module.exports = {
  mongoIdParam,
  createIncidentValidator,
  updateIncidentValidator,
  updateIncidentStatusValidator,
};
