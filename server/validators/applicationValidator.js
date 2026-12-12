const { body, param } = require('express-validator');
const Application = require('../models/Application');

const mongoIdParam = [
  param('id').isMongoId().withMessage('Invalid application ID format'),
];

const applicationBodyValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Application name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Application name must be between 2 and 100 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Description is required')
    .isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('repositoryUrl')
    .trim()
    .notEmpty()
    .withMessage('Repository URL is required')
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Repository URL must be a valid http:// or https:// URL'),
  body('technologies')
    .customSanitizer((value) => {
      if (typeof value === 'string') {
        return value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      }
      if (Array.isArray(value)) {
        return value.map((item) => String(item).trim()).filter(Boolean);
      }
      return value;
    })
    .isArray({ min: 1 })
    .withMessage('Provide at least one technology in the stack'),
  body('environment')
    .trim()
    .isIn(Application.ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${Application.ENVIRONMENTS.join(', ')}`),
  body('owner')
    .trim()
    .notEmpty()
    .withMessage('Owner is required')
    .isLength({ max: 100 })
    .withMessage('Owner cannot exceed 100 characters'),
  body('status')
    .optional()
    .trim()
    .isIn(Application.APP_STATUSES)
    .withMessage(`Status must be one of: ${Application.APP_STATUSES.join(', ')}`),
];

module.exports = {
  mongoIdParam,
  applicationBodyValidator,
};
