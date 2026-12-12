const { body, param } = require('express-validator');
const Deployment = require('../models/Deployment');

const mongoIdParam = [
  param('id').isMongoId().withMessage('Invalid deployment ID format'),
];

const createDeploymentValidator = [
  body('application')
    .notEmpty()
    .withMessage('Application is required')
    .isMongoId()
    .withMessage('Invalid application ID'),
  body('version')
    .trim()
    .notEmpty()
    .withMessage('Version number is required')
    .isLength({ max: 50 })
    .withMessage('Version cannot exceed 50 characters'),
  body('environment')
    .trim()
    .isIn(Deployment.DEPLOYMENT_ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${Deployment.DEPLOYMENT_ENVIRONMENTS.join(', ')}`),
  body('branch')
    .trim()
    .notEmpty()
    .withMessage('Branch name is required')
    .isLength({ max: 100 })
    .withMessage('Branch name cannot exceed 100 characters'),
  body('commitId')
    .trim()
    .notEmpty()
    .withMessage('Commit ID is required')
    .isLength({ min: 4, max: 64 })
    .withMessage('Commit ID must be between 4 and 64 characters'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Deployment notes cannot exceed 1000 characters'),
];

const updateDeploymentStatusValidator = [
  ...mongoIdParam,
  body('status')
    .trim()
    .notEmpty()
    .withMessage('Deployment status is required')
    .isIn(Deployment.DEPLOYMENT_STATUSES)
    .withMessage(`Status must be one of: ${Deployment.DEPLOYMENT_STATUSES.join(', ')}`),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes cannot exceed 1000 characters'),
];

module.exports = {
  mongoIdParam,
  createDeploymentValidator,
  updateDeploymentStatusValidator,
};
