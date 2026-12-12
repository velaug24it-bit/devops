const Activity = require('../models/Activity');

/**
 * Persists an audit trail entry in MongoDB without crashing the primary workflow if logging fails.
 * @param {Object} params
 * @param {string|import('mongoose').Types.ObjectId} params.userId
 * @param {string} params.action
 * @param {string} params.description
 * @param {'Auth'|'Application'|'Deployment'|'Incident'} params.resourceType
 * @param {string|import('mongoose').Types.ObjectId} params.resourceId
 * @param {Object} [params.metadata]
 */
async function logActivity({ userId, action, description, resourceType, resourceId, metadata = null }) {
  try {
    await Activity.create({
      user: userId,
      action,
      description,
      resourceType,
      resourceId,
      metadata,
    });
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[ActivityLogger Error]', error.message);
    }
  }
}

module.exports = logActivity;
