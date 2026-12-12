const request = require('supertest');
const app = require('../server');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

async function createAuthUser(overrides = {}) {
  const payload = {
    name: overrides.name || 'Dev User',
    email: overrides.email || 'dev@frigga.dev',
    password: 'Password123',
    confirmPassword: 'Password123',
  };
  const res = await request(app).post('/api/auth/register').send(payload);
  return {
    token: res.body.accessToken,
    user: res.body.user,
  };
}

describe('Core DevOpsPulse End-to-End API Workflows', () => {
  test('Rejects unauthorized requests across protected modules', async () => {
    const endpoints = [
      ['get', '/api/applications'],
      ['get', '/api/deployments'],
      ['get', '/api/incidents'],
      ['get', '/api/dashboard/stats'],
      ['get', '/api/analytics/deployments'],
      ['get', '/api/activities'],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.statusCode).toBe(401);
    }
  });

  test('Applications CRUD, ownership isolation, and validation', async () => {
    const owner = await createAuthUser({ email: 'owner@frigga.dev' });
    const otherUser = await createAuthUser({ name: 'Other', email: 'other@frigga.dev' });

    // Create invalid app URL
    const invalidRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Billing API',
        description: 'Handles billing',
        repositoryUrl: 'not-a-valid-url',
        technologies: ['Node.js'],
        environment: 'Production',
        owner: 'Platform Team',
      });
    expect(invalidRes.statusCode).toBe(400);

    // Create valid app
    const createRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Billing API',
        description: 'Core invoice and payment microservice',
        repositoryUrl: 'https://github.com/frigga/billing-api',
        technologies: ['Node.js', 'Express', 'MongoDB'],
        environment: 'Production',
        owner: 'Platform Team',
        status: 'Active',
      });
    expect(createRes.statusCode).toBe(201);
    const appId = createRes.body.data._id;
    expect(createRes.body.data.identifier).toMatch(/^APP-/);

    // Ownership isolation check
    const forbiddenGet = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(forbiddenGet.statusCode).toBe(403);

    // Update app
    const updateRes = await request(app)
      .put(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({
        name: 'Billing API v2',
        description: 'Updated microservice description',
        repositoryUrl: 'https://github.com/frigga/billing-api',
        technologies: ['Node.js', 'Express', 'MongoDB', 'Redis'],
        environment: 'Staging',
        owner: 'Payments Squad',
        status: 'Maintenance',
      });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.name).toBe('Billing API v2');
    expect(updateRes.body.data.status).toBe('Maintenance');

    // Search & filter
    const listRes = await request(app)
      .get('/api/applications?search=Billing&environment=Staging')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    // Delete app
    const deleteRes = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(deleteRes.statusCode).toBe(200);

    const afterDelete = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(afterDelete.statusCode).toBe(404);
  });

  test('Deployment simulation workflow, transition guards, Incidents resolution, Dashboard & Analytics', async () => {
    const { token } = await createAuthUser();

    // 1. Create App
    const appRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Auth Gateway',
        description: 'Centralized OAuth2 and JWT service',
        repositoryUrl: 'https://github.com/frigga/auth-gateway',
        technologies: ['Node.js', 'Redis'],
        environment: 'Production',
        owner: 'Security Team',
      });
    const appId = appRes.body.data._id;

    // 2. Create Deployment (starts Pending)
    const depRes = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        application: appId,
        version: 'v2.4.0',
        environment: 'Production',
        branch: 'main',
        commitId: 'a1b2c3d4',
        notes: 'Release token rotation patch',
      });
    expect(depRes.statusCode).toBe(201);
    expect(depRes.body.data.status).toBe('Pending');
    const depId = depRes.body.data._id;

    // 3. Invalid transition Pending -> Successful must fail
    const badTransition = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });
    expect(badTransition.statusCode).toBe(400);

    // 4. Start deployment Pending -> Running
    const startRes = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });
    expect(startRes.statusCode).toBe(200);
    expect(startRes.body.data.status).toBe('Running');
    expect(startRes.body.data.startedAt).toBeTruthy();

    // Cannot delete a Running deployment
    const deleteRunning = await request(app)
      .delete(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleteRunning.statusCode).toBe(400);

    // 5. Complete deployment Running -> Successful
    const successRes = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });
    expect(successRes.statusCode).toBe(200);
    expect(successRes.body.data.status).toBe('Successful');
    expect(successRes.body.data.completedAt).toBeTruthy();

    // 6. Report an incident linked to application & deployment
    const incRes = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Elevated 502 errors after rollout',
        description: 'Upstream timeout spike observed on /oauth/token',
        application: appId,
        deployment: depId,
        severity: 'Critical',
        assignedTo: 'Priya Nair',
      });
    expect(incRes.statusCode).toBe(201);
    expect(incRes.body.data.status).toBe('Open');
    expect(incRes.body.data.incidentId).toMatch(/^INC-/);
    const incId = incRes.body.data._id;

    // 7. Resolving without resolutionNotes must fail
    const badResolve = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Resolved' });
    expect(badResolve.statusCode).toBe(400);

    // 8. Resolving with resolutionNotes succeeds
    const goodResolve = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'Resolved',
        resolutionNotes: 'Increased upstream keepalive timeout and restarted workers.',
      });
    expect(goodResolve.statusCode).toBe(200);
    expect(goodResolve.body.data.status).toBe('Resolved');
    expect(goodResolve.body.data.resolvedAt).toBeTruthy();

    // 9. Dashboard stats reflect live DB counts
    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(statsRes.statusCode).toBe(200);
    expect(statsRes.body.data.summary.totalApplications).toBe(1);
    expect(statsRes.body.data.summary.totalDeployments).toBe(1);
    expect(statsRes.body.data.summary.successfulDeployments).toBe(1);
    expect(statsRes.body.data.summary.resolvedIncidents).toBe(1);
    expect(statsRes.body.data.summary.deploymentSuccessRate).toBe(100);

    // 10. Analytics & Activities endpoints return real records
    const [depAnalytics, incAnalytics, envAnalytics, activitiesRes] = await Promise.all([
      request(app).get('/api/analytics/deployments?days=30').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/analytics/incidents?days=30').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/analytics/environments?days=30').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/activities').set('Authorization', `Bearer ${token}`),
    ]);

    expect(depAnalytics.statusCode).toBe(200);
    expect(depAnalytics.body.data.summary.total).toBe(1);
    expect(incAnalytics.statusCode).toBe(200);
    expect(incAnalytics.body.data.summary.resolved).toBe(1);
    expect(envAnalytics.statusCode).toBe(200);
    expect(activitiesRes.statusCode).toBe(200);
    expect(activitiesRes.body.data.length).toBeGreaterThanOrEqual(5);
  });

  test('Seeds realistic demo dataset into an empty workspace and prevents duplicate seeding', async () => {
    const { token } = await createAuthUser({ email: 'seeder@frigga.dev' });

    const seedRes = await request(app)
      .post('/api/dashboard/seed-demo')
      .set('Authorization', `Bearer ${token}`);

    expect(seedRes.statusCode).toBe(201);
    expect(seedRes.body.data.applications).toBe(6);
    expect(seedRes.body.data.deployments).toBe(14);
    expect(seedRes.body.data.incidents).toBe(6);

    const duplicateSeed = await request(app)
      .post('/api/dashboard/seed-demo')
      .set('Authorization', `Bearer ${token}`);
    expect(duplicateSeed.statusCode).toBe(409);

    const statsRes = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(statsRes.statusCode).toBe(200);
    expect(statsRes.body.data.summary.totalApplications).toBe(6);
    expect(statsRes.body.data.summary.totalDeployments).toBe(14);
  });
});
