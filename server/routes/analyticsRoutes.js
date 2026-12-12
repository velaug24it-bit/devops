const express = require('express');
const {
  getDeploymentAnalytics,
  getIncidentAnalytics,
  getEnvironmentAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/deployments', getDeploymentAnalytics);
router.get('/incidents', getIncidentAnalytics);
router.get('/environments', getEnvironmentAnalytics);

module.exports = router;
