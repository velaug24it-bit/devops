const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');
const Activity = require('../models/Activity');

function daysAgo(days, hoursOffset = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(10 + hoursOffset, 15, 0, 0);
  return date;
}

/**
 * Seeds realistic sample applications, deployments, incidents, and activity logs
 * into MongoDB for a given user ID. Idempotent if the user already has applications.
 * @param {import('mongoose').Types.ObjectId|string} userId
 * @returns {Promise<{ seeded: boolean, counts: Object }>}
 */
async function seedDemoDataForUser(userId) {
  const existingCount = await Application.countDocuments({ createdBy: userId });
  if (existingCount > 0) {
    return {
      seeded: false,
      counts: { applications: 0, deployments: 0, incidents: 0, activities: 0 },
    };
  }

  const appsPayload = [
    {
      name: 'Auth Gateway API',
      description: 'Centralized OAuth2, JWT issuance, and session rotation service.',
      repositoryUrl: 'https://github.com/frigga-labs/auth-gateway-api',
      technologies: ['Node.js', 'Express', 'Redis', 'JWT'],
      environment: 'Production',
      owner: 'Identity & Security Team',
      status: 'Active',
      createdBy: userId,
      createdAt: daysAgo(18),
      updatedAt: daysAgo(1),
    },
    {
      name: 'Billing & Payments Core',
      description: 'Handles subscription invoicing, webhooks, and payment ledger reconciliation.',
      repositoryUrl: 'https://github.com/frigga-labs/billing-payments-core',
      technologies: ['Node.js', 'MongoDB', 'Stripe SDK'],
      environment: 'Production',
      owner: 'FinOps Squad',
      status: 'Active',
      createdBy: userId,
      createdAt: daysAgo(16),
      updatedAt: daysAgo(2),
    },
    {
      name: 'Customer Portal Web',
      description: 'Self-service cloud control panel and usage billing React dashboard.',
      repositoryUrl: 'https://github.com/frigga-labs/customer-portal-web',
      technologies: ['React', 'Vite', 'Tailwind CSS'],
      environment: 'Staging',
      owner: 'Frontend Experience',
      status: 'Active',
      createdBy: userId,
      createdAt: daysAgo(14),
      updatedAt: daysAgo(1),
    },
    {
      name: 'Telemetry Stream Worker',
      description: 'High-throughput metrics ingestion and alert evaluation worker.',
      repositoryUrl: 'https://github.com/frigga-labs/telemetry-stream-worker',
      technologies: ['Node.js', 'Kafka', 'TimescaleDB'],
      environment: 'Production',
      owner: 'Observability Team',
      status: 'Maintenance',
      createdBy: userId,
      createdAt: daysAgo(12),
      updatedAt: daysAgo(0),
    },
    {
      name: 'Notification Dispatcher',
      description: 'Multi-channel email, Slack, and PagerDuty alert delivery service.',
      repositoryUrl: 'https://github.com/frigga-labs/notification-dispatcher',
      technologies: ['Node.js', 'RabbitMQ', 'SendGrid'],
      environment: 'Testing',
      owner: 'Messaging Squad',
      status: 'Active',
      createdBy: userId,
      createdAt: daysAgo(10),
      updatedAt: daysAgo(3),
    },
    {
      name: 'Legacy Reporting Service',
      description: 'Scheduled CSV/PDF compliance export service pending archival.',
      repositoryUrl: 'https://github.com/frigga-labs/legacy-reporting-service',
      technologies: ['Python', 'Flask', 'PostgreSQL'],
      environment: 'Development',
      owner: 'Data Platform',
      status: 'Inactive',
      createdBy: userId,
      createdAt: daysAgo(25),
      updatedAt: daysAgo(9),
    },
  ];

  const createdApps = await Application.insertMany(appsPayload);
  const [authApp, billingApp, portalApp, telemetryApp, notifyApp, legacyApp] = createdApps;

  const deploymentsPayload = [
    {
      application: authApp._id,
      user: userId,
      version: 'v2.3.0',
      environment: 'Staging',
      branch: 'main',
      commitId: '4a9f12c0',
      notes: 'Pre-release token rotation hardening',
      status: 'Successful',
      startedAt: daysAgo(11, 1),
      completedAt: new Date(daysAgo(11, 1).getTime() + 95 * 1000),
      createdAt: daysAgo(11, 1),
    },
    {
      application: authApp._id,
      user: userId,
      version: 'v2.3.1',
      environment: 'Production',
      branch: 'main',
      commitId: '7c2e81b4',
      notes: 'Production rollout of refresh cookie rotation',
      status: 'Successful',
      startedAt: daysAgo(10, 2),
      completedAt: new Date(daysAgo(10, 2).getTime() + 110 * 1000),
      createdAt: daysAgo(10, 2),
    },
    {
      application: billingApp._id,
      user: userId,
      version: 'v1.8.0',
      environment: 'Testing',
      branch: 'feat/tax-engine',
      commitId: '91d3a4f2',
      notes: 'Automated invoice tax integration suite',
      status: 'Successful',
      startedAt: daysAgo(9, 1),
      completedAt: new Date(daysAgo(9, 1).getTime() + 74 * 1000),
      createdAt: daysAgo(9, 1),
    },
    {
      application: billingApp._id,
      user: userId,
      version: 'v1.8.1',
      environment: 'Production',
      branch: 'main',
      commitId: 'e54b19d8',
      notes: 'Hotfix for webhook timeout handling',
      status: 'Failed',
      startedAt: daysAgo(8, 3),
      completedAt: new Date(daysAgo(8, 3).getTime() + 62 * 1000),
      createdAt: daysAgo(8, 3),
    },
    {
      application: billingApp._id,
      user: userId,
      version: 'v1.8.2',
      environment: 'Production',
      branch: 'main',
      commitId: 'b82c44a1',
      notes: 'Increased signature verification pool timeout',
      status: 'Successful',
      startedAt: daysAgo(7, 0),
      completedAt: new Date(daysAgo(7, 0).getTime() + 88 * 1000),
      createdAt: daysAgo(7, 0),
    },
    {
      application: portalApp._id,
      user: userId,
      version: 'v4.1.0',
      environment: 'Development',
      branch: 'feat/dark-theme',
      commitId: '3f11a9c7',
      notes: 'Dark navy UI theme preview build',
      status: 'Successful',
      startedAt: daysAgo(6, 2),
      completedAt: new Date(daysAgo(6, 2).getTime() + 55 * 1000),
      createdAt: daysAgo(6, 2),
    },
    {
      application: portalApp._id,
      user: userId,
      version: 'v4.1.2',
      environment: 'Staging',
      branch: 'release/4.1',
      commitId: '88fa20e3',
      notes: 'CDN cache invalidation header update',
      status: 'Successful',
      startedAt: daysAgo(5, 1),
      completedAt: new Date(daysAgo(5, 1).getTime() + 68 * 1000),
      createdAt: daysAgo(5, 1),
    },
    {
      application: telemetryApp._id,
      user: userId,
      version: 'v3.0.0',
      environment: 'Production',
      branch: 'main',
      commitId: 'c102f8b9',
      notes: 'Kafka consumer batching v3 upgrade',
      status: 'Rolled Back',
      startedAt: daysAgo(4, 2),
      completedAt: new Date(daysAgo(4, 2).getTime() + 140 * 1000),
      createdAt: daysAgo(4, 2),
    },
    {
      application: notifyApp._id,
      user: userId,
      version: 'v1.4.5',
      environment: 'Testing',
      branch: 'main',
      commitId: '52ab71c2',
      notes: 'PagerDuty v2 webhook payload update',
      status: 'Successful',
      startedAt: daysAgo(3, 1),
      completedAt: new Date(daysAgo(3, 1).getTime() + 49 * 1000),
      createdAt: daysAgo(3, 1),
    },
    {
      application: authApp._id,
      user: userId,
      version: 'v2.4.0',
      environment: 'Production',
      branch: 'main',
      commitId: '6d49e1f0',
      notes: 'Rate limiter tuning & Redis failover patch',
      status: 'Failed',
      startedAt: daysAgo(2, 3),
      completedAt: new Date(daysAgo(2, 3).getTime() + 53 * 1000),
      createdAt: daysAgo(2, 3),
    },
    {
      application: authApp._id,
      user: userId,
      version: 'v2.4.1',
      environment: 'Production',
      branch: 'hotfix/keepalive',
      commitId: 'a91c3e77',
      notes: 'Upstream keepalive fix verified on staging',
      status: 'Successful',
      startedAt: daysAgo(1, 2),
      completedAt: new Date(daysAgo(1, 2).getTime() + 81 * 1000),
      createdAt: daysAgo(1, 2),
    },
    {
      application: portalApp._id,
      user: userId,
      version: 'v4.2.0',
      environment: 'Production',
      branch: 'main',
      commitId: 'f03d772a',
      notes: 'Live analytics chart optimizations',
      status: 'Successful',
      startedAt: daysAgo(1, 4),
      completedAt: new Date(daysAgo(1, 4).getTime() + 72 * 1000),
      createdAt: daysAgo(1, 4),
    },
    {
      application: telemetryApp._id,
      user: userId,
      version: 'v3.0.1',
      environment: 'Staging',
      branch: 'fix/partition-lag',
      commitId: '17ec90b5',
      notes: 'Canary rollout verifying eu-west partition lag',
      status: 'Running',
      startedAt: daysAgo(0, 1),
      completedAt: null,
      createdAt: daysAgo(0, 1),
    },
    {
      application: legacyApp._id,
      user: userId,
      version: 'v0.9.8',
      environment: 'Development',
      branch: 'chore/archive',
      commitId: '22bc41e9',
      notes: 'Final archival snapshot awaiting approval',
      status: 'Pending',
      startedAt: null,
      completedAt: null,
      createdAt: daysAgo(0, 2),
    },
  ];

  const createdDeployments = await Deployment.insertMany(deploymentsPayload);
  const failedBillingDep = createdDeployments[3];
  const rolledBackTelemetryDep = createdDeployments[7];
  const failedAuthDep = createdDeployments[9];
  const portalStagingDep = createdDeployments[6];

  const incidentsPayload = [
    {
      title: 'Elevated 502 Bad Gateway rate on /oauth/token',
      description:
        'Synthetic probes reported intermittent 502 responses from Auth Gateway upstream workers following v2.4.0 rollout.',
      application: authApp._id,
      deployment: failedAuthDep._id,
      severity: 'Critical',
      assignedTo: 'Priya Nair',
      status: 'Open',
      resolutionNotes: '',
      createdBy: userId,
      createdAt: daysAgo(0, 0),
    },
    {
      title: 'Kafka consumer lag spike on eu-west telemetry partition',
      description:
        'Partition lag climbed above 45k events after v3.0.0 batching release; rolled back to v2.9.4 while investigating v3.0.1 canary.',
      application: telemetryApp._id,
      deployment: rolledBackTelemetryDep._id,
      severity: 'High',
      assignedTo: 'Rohan Mehta',
      status: 'Investigating',
      resolutionNotes: '',
      createdBy: userId,
      createdAt: daysAgo(1, 1),
    },
    {
      title: 'Webhook signature verification timeout during peak checkout',
      description:
        'Payment confirmation webhooks timed out at 5s threshold during flash traffic spike.',
      application: billingApp._id,
      deployment: failedBillingDep._id,
      severity: 'Critical',
      assignedTo: 'Ananya Iyer',
      status: 'Resolved',
      resolutionNotes:
        'Deployed v1.8.2 increasing verification worker concurrency and connection keepalive.',
      createdBy: userId,
      resolvedAt: daysAgo(7, 2),
      createdAt: daysAgo(8, 3),
    },
    {
      title: 'Stale CDN cache serving previous portal bundle',
      description:
        'Users reported mismatched asset hashes after staging rollout until cache purge completed.',
      application: portalApp._id,
      deployment: portalStagingDep._id,
      severity: 'Medium',
      assignedTo: 'Vikram Patel',
      status: 'Resolved',
      resolutionNotes:
        'Added immutable cache-control headers for hashed assets and automated CDN invalidation.',
      createdBy: userId,
      resolvedAt: daysAgo(5, 3),
      createdAt: daysAgo(5, 2),
    },
    {
      title: 'Non-blocking email template warning on testing sandbox',
      description:
        'Deprecated Handlebars helper logged warnings in Notification Dispatcher test queue.',
      application: notifyApp._id,
      deployment: null,
      severity: 'Low',
      assignedTo: 'DevOps Bot',
      status: 'Closed',
      resolutionNotes: 'Updated template syntax and verified test delivery.',
      createdBy: userId,
      resolvedAt: daysAgo(3, 2),
      createdAt: daysAgo(3, 0),
    },
    {
      title: 'Redis connection pool exhaustion under burst login load',
      description:
        'Session store hit max client limit during automated load test; recovered after pool sizing fix.',
      application: authApp._id,
      deployment: null,
      severity: 'High',
      assignedTo: 'Priya Nair',
      status: 'Resolved',
      resolutionNotes: 'Increased Redis connection pool ceiling from 50 to 200 and enabled idle eviction.',
      createdBy: userId,
      resolvedAt: daysAgo(9, 4),
      createdAt: daysAgo(10, 0),
    },
  ];

  const createdIncidents = await Incident.insertMany(incidentsPayload);

  const activitiesPayload = [
    ...createdApps.slice(0, 4).map((app, index) => ({
      user: userId,
      action: 'APPLICATION_CREATED',
      description: `Registered application "${app.name}" (${app.identifier}) in ${app.environment}.`,
      resourceType: 'Application',
      resourceId: app._id,
      createdAt: daysAgo(15 - index),
    })),
    {
      user: userId,
      action: 'DEPLOYMENT_SUCCESSFUL',
      description: `Marked deployment v2.4.1 successful for "Auth Gateway API" (Production).`,
      resourceType: 'Deployment',
      resourceId: createdDeployments[10]._id,
      createdAt: daysAgo(1, 2),
    },
    {
      user: userId,
      action: 'DEPLOYMENT_ROLLED_BACK',
      description: `Rolled back deployment v3.0.0 for "Telemetry Stream Worker" (Production).`,
      resourceType: 'Deployment',
      resourceId: rolledBackTelemetryDep._id,
      createdAt: daysAgo(4, 2),
    },
    {
      user: userId,
      action: 'DEPLOYMENT_STARTED',
      description: `Started simulated deployment v3.0.1 for "Telemetry Stream Worker" (Staging).`,
      resourceType: 'Deployment',
      resourceId: createdDeployments[12]._id,
      createdAt: daysAgo(0, 1),
    },
    {
      user: userId,
      action: 'INCIDENT_RESOLVED',
      description: `Resolved incident ${createdIncidents[2].incidentId} ("${createdIncidents[2].title}").`,
      resourceType: 'Incident',
      resourceId: createdIncidents[2]._id,
      createdAt: daysAgo(7, 2),
    },
    {
      user: userId,
      action: 'INCIDENT_REPORTED',
      description: `Reported Critical incident ${createdIncidents[0].incidentId}: "${createdIncidents[0].title}".`,
      resourceType: 'Incident',
      resourceId: createdIncidents[0]._id,
      createdAt: daysAgo(0, 0),
    },
  ];

  const createdActivities = await Activity.insertMany(activitiesPayload);

  return {
    seeded: true,
    counts: {
      applications: createdApps.length,
      deployments: createdDeployments.length,
      incidents: createdIncidents.length,
      activities: createdActivities.length,
    },
  };
}

module.exports = seedDemoDataForUser;
