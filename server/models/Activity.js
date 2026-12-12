const mongoose = require('mongoose');

const RESOURCE_TYPES = ['Auth', 'Application', 'Deployment', 'Incident'];

const activitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: [500, 'Activity description cannot exceed 500 characters'],
    },
    resourceType: {
      type: String,
      enum: RESOURCE_TYPES,
      required: true,
    },
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

activitySchema.index({ user: 1, createdAt: -1 });
activitySchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

const Activity = mongoose.model('Activity', activitySchema);
Activity.RESOURCE_TYPES = RESOURCE_TYPES;

module.exports = Activity;
