const express = require('express');
const {
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  updateIncidentStatus,
} = require('../controllers/incidentController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  mongoIdParam,
  createIncidentValidator,
  updateIncidentValidator,
  updateIncidentStatusValidator,
} = require('../validators/incidentValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getIncidents).post(createIncidentValidator, validateRequest, createIncident);

router
  .route('/:id')
  .get(mongoIdParam, validateRequest, getIncidentById)
  .put(updateIncidentValidator, validateRequest, updateIncident);

router.patch('/:id/status', updateIncidentStatusValidator, validateRequest, updateIncidentStatus);

module.exports = router;
