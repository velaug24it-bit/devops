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

async function createAuthUser(email = 'dev@frigga.dev') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Dev User',
      email,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
  return { token: res.body.accessToken, user: res.body.user };
}

async function seedWorkspace(token) {
  const appRes = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Dashboard App',
      description: 'App used for dashboard aggregation tests',
      repositoryUrl: 'https://github.com/frigga/dashboard-app',
      technologies: ['Node.js'],
      environment: 'Production',
      owner: 'Platform Team',
    });
  const appId = appRes.body.data._id;

  const depRes = await request(app)
    .post('/api/deployments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      application: appId.toString(),
      version: 'v1.0.0',
      environment: 'Production',
      branch: 'main',
      commitId: 'abc12345',
    });
  const depId = depRes.body.data._id;
  await request(app)
    .patch(`/api/deployments/${depId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'Running' });
  await request(app)
    .patch(`/api/deployments/${depId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status: 'Successful' });

  const incRes = await request(app)
    .post('/api/incidents')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Dashboard incident',
      description: 'Used for dashboard stats test',
      application: appId.toString(),
      deployment: depId.toString(),
      severity: 'High',
    });
  return { appId, depId, incId: incRes.body.data._id };
}

describe('Dashboard API', () => {
  test('returns zeroed stats for a fresh user', async () => {
    const { token } = await createAuthUser();

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.totalApplications).toBe(0);
    expect(res.body.data.summary.totalDeployments).toBe(0);
    expect(res.body.data.summary.successfulDeployments).toBe(0);
    expect(res.body.data.summary.failedDeployments).toBe(0);
    expect(res.body.data.summary.deploymentSuccessRate).toBe(0);
    expect(res.body.data.summary.openIncidents).toBe(0);
    expect(res.body.data.charts.deploymentActivity).toHaveLength(14);
    expect(res.body.data.charts.incidentSeverity).toHaveLength(4);
    expect(res.body.data.charts.environmentDeployments).toHaveLength(4);
    expect(res.body.data.recentDeployments).toEqual([]);
    expect(res.body.data.recentIncidents).toEqual([]);
  });

  test('aggregates KPIs correctly from live database counts', async () => {
    const { token } = await createAuthUser();
    await seedWorkspace(token);

    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    const { summary, charts, recentDeployments, recentIncidents } = res.body.data;
    expect(summary.totalApplications).toBe(1);
    expect(summary.totalDeployments).toBe(1);
    expect(summary.successfulDeployments).toBe(1);
    expect(summary.failedDeployments).toBe(0);
    expect(summary.deploymentSuccessRate).toBe(100);
    expect(summary.openIncidents).toBe(1);
    expect(summary.resolvedIncidents).toBe(0);
    expect(charts.deploymentActivity).toHaveLength(14);
    expect(charts.incidentSeverity).toHaveLength(4);
    expect(charts.environmentDeployments).toHaveLength(4);
    expect(recentDeployments).toHaveLength(1);
    expect(recentIncidents).toHaveLength(1);
  });

  test('recent deployments and incidents are scoped to the requesting user', async () => {
    const a = await createAuthUser('a@frigga.dev');
    await seedWorkspace(a.token);
    const b = await createAuthUser('b@frigga.dev');

    const resB = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${b.token}`);

    expect(resB.body.data.summary.totalApplications).toBe(0);
    expect(resB.body.data.recentDeployments).toHaveLength(0);
    expect(resB.body.data.recentIncidents).toHaveLength(0);
  });

  test('returns recent activities timeline', async () => {
    const { token } = await createAuthUser();
    await seedWorkspace(token);

    const res = await request(app)
      .get('/api/dashboard/recent-activities')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
    const actions = res.body.data.map((a) => a.action);
    expect(actions).toContain('APPLICATION_CREATED');
  });

  test('seed-demo populates an empty workspace and rejects a second seed (409)', async () => {
    const { token } = await createAuthUser('seeder@frigga.dev');

    const seedRes = await request(app)
      .post('/api/dashboard/seed-demo')
      .set('Authorization', `Bearer ${token}`);

    expect(seedRes.statusCode).toBe(201);
    expect(seedRes.body.data.applications).toBe(6);
    expect(seedRes.body.data.deployments).toBe(14);
    expect(seedRes.body.data.incidents).toBe(6);

    const dup = await request(app)
      .post('/api/dashboard/seed-demo')
      .set('Authorization', `Bearer ${token}`);
    expect(dup.statusCode).toBe(409);

    const stats = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(stats.body.data.summary.totalApplications).toBe(6);
    expect(stats.body.data.summary.totalDeployments).toBe(14);
  });

  test('requires authentication (401) for stats, recent-activities, and seed-demo', async () => {
    const stats = await request(app).get('/api/dashboard/stats');
    expect(stats.statusCode).toBe(401);

    const recent = await request(app).get('/api/dashboard/recent-activities');
    expect(recent.statusCode).toBe(401);

    const seed = await request(app).post('/api/dashboard/seed-demo');
    expect(seed.statusCode).toBe(401);
  });
});
