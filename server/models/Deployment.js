const mongoose = require('mongoose');

const DEPLOYMENT_ENVIRONMENTS = ['Development', 'Testing', 'Staging', 'Production'];
const DEPLOYMENT_STATUSES = ['Pending', 'Running', 'Successful', 'Failed', 'Rolled Back'];

const ALLOWED_TRANSITIONS = {
  Pending: ['Running'],
  Running: ['Successful', 'Failed'],
  Successful: ['Rolled Back'],
  Failed: ['Rolled Back'],
  'Rolled Back': [],
};

const deploymentSchema = new mongoose.Schema(
  {
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: [true, 'Application is required'],
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    version: {
      type: String,
      required: [true, 'Version number is required'],
      trim: true,
      maxlength: [50, 'Version cannot exceed 50 characters'],
    },
    environment: {
      type: String,
      enum: DEPLOYMENT_ENVIRONMENTS,
      required: [true, 'Environment is required'],
    },
    branch: {
      type: String,
      required: [true, 'Branch name is required'],
      trim: true,
      maxlength: [100, 'Branch name cannot exceed 100 characters'],
    },
    commitId: {
      type: String,
      required: [true, 'Commit ID is required'],
      trim: true,
      minlength: [4, 'Commit ID must be at least 4 characters'],
      maxlength: [64, 'Commit ID cannot exceed 64 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: DEPLOYMENT_STATUSES,
      default: 'Pending',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

deploymentSchema.index({ user: 1, createdAt: -1 });
deploymentSchema.index({ application: 1, createdAt: -1 });
deploymentSchema.index({ user: 1, status: 1, environment: 1 });

const Deployment = mongoose.model('Deployment', deploymentSchema);
Deployment.DEPLOYMENT_ENVIRONMENTS = DEPLOYMENT_ENVIRONMENTS;
Deployment.DEPLOYMENT_STATUSES = DEPLOYMENT_STATUSES;
Deployment.ALLOWED_TRANSITIONS = ALLOWED_TRANSITIONS;

module.exports = Deployment;
