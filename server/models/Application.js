const crypto = require('crypto');
const mongoose = require('mongoose');

const ENVIRONMENTS = ['Development', 'Testing', 'Staging', 'Production'];
const APP_STATUSES = ['Active', 'Inactive', 'Maintenance'];

const applicationSchema = new mongoose.Schema(
  {
    identifier: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () => `APP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    name: {
      type: String,
      required: [true, 'Application name is required'],
      trim: true,
      minlength: [2, 'Application name must be at least 2 characters'],
      maxlength: [100, 'Application name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    repositoryUrl: {
      type: String,
      required: [true, 'Repository URL is required'],
      trim: true,
      match: [/^https?:\/\/.+/i, 'Repository URL must start with http:// or https://'],
    },
    technologies: {
      type: [String],
      required: [true, 'At least one technology is required'],
      validate: {
        validator(arr) {
          return Array.isArray(arr) && arr.length > 0 && arr.every((t) => typeof t === 'string' && t.trim().length > 0);
        },
        message: 'At least one valid technology stack item is required',
      },
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      required: [true, 'Environment is required'],
    },
    owner: {
      type: String,
      required: [true, 'Owner is required'],
      trim: true,
      maxlength: [100, 'Owner name cannot exceed 100 characters'],
    },
    status: {
      type: String,
      enum: APP_STATUSES,
      default: 'Active',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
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

applicationSchema.index({ createdBy: 1, name: 1 }, { unique: true });
applicationSchema.index({ createdBy: 1, environment: 1, status: 1 });
applicationSchema.index({ createdBy: 1, createdAt: -1 });

const Application = mongoose.model('Application', applicationSchema);
Application.ENVIRONMENTS = ENVIRONMENTS;
Application.APP_STATUSES = APP_STATUSES;

module.exports = Application;
