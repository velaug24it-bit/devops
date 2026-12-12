const express = require('express');
const {
  getDeployments,
  getDeploymentById,
  createDeployment,
  updateDeploymentStatus,
  deleteDeployment,
} = require('../controllers/deploymentController');
const { protect } = require('../middleware/authMiddleware');
const validateRequest = require('../middleware/validateMiddleware');
const {
  mongoIdParam,
  createDeploymentValidator,
  updateDeploymentStatusValidator,
} = require('../validators/deploymentValidator');

const router = express.Router();

router.use(protect);

router.route('/').get(getDeployments).post(createDeploymentValidator, validateRequest, createDeployment);

router
  .route('/:id')
  .get(mongoIdParam, validateRequest, getDeploymentById)
  .delete(mongoIdParam, validateRequest, deleteDeployment);

router.patch('/:id/status', updateDeploymentStatusValidator, validateRequest, updateDeploymentStatus);

module.exports = router;
