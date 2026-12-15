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

async function seedAppAndDeployment(token, environment = 'Production') {
  const appRes = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: `Analytics App ${environment}`,
      description: 'App used for analytics tests',
      repositoryUrl: 'https://github.com/frigga/analytics-app',
      technologies: ['Node.js'],
      environment,
      owner: 'Platform Team',
    });
  const appId = appRes.body.data._id;

  const depRes = await request(app)
    .post('/api/deployments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      application: appId.toString(),
      version: 'v1.0.0',
      environment,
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

  await request(app)
    .post('/api/incidents')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Analytics incident',
      description: 'Used for analytics tests',
      application: appId.toString(),
      deployment: depId.toString(),
      severity: 'Critical',
    });

  return { appId, depId };
}

describe('Analytics API', () => {
  test('GET /analytics/deployments returns summary, overTime, and byApplication', async () => {
    const { token } = await createAuthUser();
    await seedAppAndDeployment(token);

    const res = await request(app)
      .get('/api/analytics/deployments?days=30')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.total).toBe(1);
    expect(res.body.data.summary.successful).toBe(1);
    expect(res.body.data.summary.successRate).toBe(100);
    expect(Array.isArray(res.body.data.overTime)).toBe(true);
    expect(res.body.data.overTime).toHaveLength(30);
    expect(Array.isArray(res.body.data.byApplication)).toBe(true);
    expect(res.body.data.byApplication[0].total).toBe(1);
    expect(res.body.data.byApplication[0].successful).toBe(1);
  });

  test('GET /analytics/incidents returns severity/status breakdowns and trends', async () => {
    const { token } = await createAuthUser();
    await seedAppAndDeployment(token);

    const res = await request(app)
      .get('/api/analytics/incidents?days=30')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.summary.total).toBe(1);
    expect(res.body.data.summary.resolved).toBe(0);
    expect(res.body.data.bySeverity).toHaveLength(4);
    expect(res.body.data.byStatus).toHaveLength(4);
    expect(res.body.data.overTime).toHaveLength(30);
  });

  test('GET /analytics/environments returns one row per environment', async () => {
    const { token } = await createAuthUser();
    await seedAppAndDeployment(token);

    const res = await request(app)
      .get('/api/analytics/environments?days=30')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.environments).toHaveLength(4);
    const prod = res.body.data.environments.find((e) => e.environment === 'Production');
    expect(prod.applications).toBe(1);
    expect(prod.total).toBe(1);
    expect(prod.successful).toBe(1);
  });

  test('empty workspace returns zeroed analytics with correct array lengths', async () => {
    const { token } = await createAuthUser();

    const dep = await request(app)
      .get('/api/analytics/deployments')
      .set('Authorization', `Bearer ${token}`);
    expect(dep.statusCode).toBe(200);
    expect(dep.body.data.summary.total).toBe(0);
    expect(dep.body.data.overTime).toHaveLength(30); // default window

    const inc = await request(app)
      .get('/api/analytics/incidents')
      .set('Authorization', `Bearer ${token}`);
    expect(inc.body.data.summary.total).toBe(0);
    expect(inc.body.data.bySeverity).toHaveLength(4);

    const env = await request(app)
      .get('/api/analytics/environments')
      .set('Authorization', `Bearer ${token}`);
    expect(env.body.data.environments).toHaveLength(4);
    expect(env.body.data.environments.every((e) => e.total === 0)).toBe(true);
  });

  test('honours the 7-day and 90-day windows', async () => {
    const { token } = await createAuthUser();
    await seedAppAndDeployment(token);

    const seven = await request(app)
      .get('/api/analytics/deployments?days=7')
      .set('Authorization', `Bearer ${token}`);
    expect(seven.body.data.overTime).toHaveLength(7);
    expect(seven.body.data.summary.total).toBe(1);

    const ninety = await request(app)
      .get('/api/analytics/deployments?days=90')
      .set('Authorization', `Bearer ${token}`);
    expect(ninety.body.data.overTime).toHaveLength(90);
  });

  test('falls back to 30 days for an invalid window value', async () => {
    const { token } = await createAuthUser();

    const res = await request(app)
      .get('/api/analytics/deployments?days=999')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.days).toBe(30);
    expect(res.body.data.overTime).toHaveLength(30);
  });

  test('requires authentication (401) for all analytics endpoints', async () => {
    const a = await request(app).get('/api/analytics/deployments');
    expect(a.statusCode).toBe(401);
    const b = await request(app).get('/api/analytics/incidents');
    expect(b.statusCode).toBe(401);
    const c = await request(app).get('/api/analytics/environments');
    expect(c.statusCode).toBe(401);
  });
});
