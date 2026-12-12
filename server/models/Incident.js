const crypto = require('crypto');
const mongoose = require('mongoose');

const INCIDENT_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const INCIDENT_STATUSES = ['Open', 'Investigating', 'Resolved', 'Closed'];

const incidentSchema = new mongoose.Schema(
  {
    incidentId: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      default: () => `INC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Incident title must be at least 3 characters'],
      maxlength: [150, 'Incident title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    application: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: [true, 'Related application is required'],
      index: true,
    },
    deployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      required: [true, 'Severity is required'],
    },
    assignedTo: {
      type: String,
      trim: true,
      maxlength: [100, 'Assignee name cannot exceed 100 characters'],
      default: 'Unassigned',
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'Open',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes cannot exceed 2000 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    resolvedAt: {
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

incidentSchema.index({ createdBy: 1, status: 1, severity: 1 });
incidentSchema.index({ application: 1, createdAt: -1 });
incidentSchema.index({ createdBy: 1, createdAt: -1 });

const Incident = mongoose.model('Incident', incidentSchema);
Incident.INCIDENT_SEVERITIES = INCIDENT_SEVERITIES;
Incident.INCIDENT_STATUSES = INCIDENT_STATUSES;

module.exports = Incident;
