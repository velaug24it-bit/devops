const express = require('express');
const { getDashboardStats, getRecentActivities, seedDemoData } = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/stats', getDashboardStats);
router.get('/recent-activities', getRecentActivities);
router.post('/seed-demo', seedDemoData);

module.exports = router;
