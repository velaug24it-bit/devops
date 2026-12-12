const express = require('express');
const {
  getApplications,
  getApplicationById,
  createApplication,
  updateApplication,
  deleteApplication,
} = require('../controllers/applicationController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const { mongoIdParam, applicationBodyValidator } = require('../validators/applicationValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getApplications).post(applicationBodyValidator, validateRequest, createApplication);

router
  .route('/:id')
  .get(mongoIdParam, validateRequest, getApplicationById)
  .put([...mongoIdParam, ...applicationBodyValidator], validateRequest, updateApplication)
  .delete(mongoIdParam, validateRequest, deleteApplication);

module.exports = router;
