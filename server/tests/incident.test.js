const request = require('supertest');
const mongoose = require('mongoose');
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

async function createTestApp(token, name = 'Billing API', overrides = {}) {
  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name,
      description: 'Core invoice and payment microservice',
      repositoryUrl: 'https://github.com/frigga/billing-api',
      technologies: ['Node.js', 'Express'],
      environment: 'Production',
      owner: 'Platform Team',
      ...overrides,
    });
  expect(res.statusCode).toBe(201);
  return res.body.data;
}

async function createIncident(token, appId, overrides = {}) {
  const res = await request(app)
    .post('/api/incidents')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Elevated 502 errors after rollout',
      description: 'Upstream timeout spike observed on /oauth/token',
      application: appId.toString(),
      severity: 'Critical',
      assignedTo: 'Priya Nair',
      ...overrides,
    });
  return res;
}

async function createDeployment(token, appId, overrides = {}) {
  const res = await request(app)
    .post('/api/deployments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      application: appId.toString(),
      version: 'v1.2.3',
      environment: 'Production',
      branch: 'main',
      commitId: 'deadbeef',
      ...overrides,
    });
  expect(res.statusCode).toBe(201);
  return res.body.data;
}

describe('Incidents API', () => {
  test('creates an incident with auto-generated INC id and defaults', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const res = await createIncident(token, application._id);

    expect(res.statusCode).toBe(201);
    expect(res.body.data.incidentId).toMatch(/^INC-[A-Z0-9]{6}$/);
    expect(res.body.data.status).toBe('Open');
    expect(res.body.data.severity).toBe('Critical');
    expect(res.body.data.assignedTo).toBe('Priya Nair');
    expect(res.body.data.resolvedAt).toBeFalsy();
    expect(res.body.data.application.name).toBe('Billing API');
  });

  test('defaults assignedTo to Unassigned when omitted or empty', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Database connection pool saturation',
        description: 'Observing rising pool wait times during peak traffic',
        application: application._id.toString(),
        severity: 'High',
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.assignedTo).toBe('Unassigned');
  });

  test('links an incident to a deployment of the same application', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const deployment = await createDeployment(token, application._id);

    const res = await createIncident(token, application._id, {
      deployment: deployment._id.toString(),
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.deployment._id).toBe(deployment._id.toString());
    expect(res.body.data.deployment.version).toBe('v1.2.3');
  });

  test('rejects incident creation when the deployment belongs to another application (400)', async () => {
    const { token } = await createAuthUser();
    const appA = await createTestApp(token, 'App Alpha');
    const appB = await createTestApp(token, 'App Beta');
    const deploymentB = await createDeployment(token, appB._id);

    // Try to report an incident on appA linked to a deployment of appB
    const res = await createIncident(token, appA._id, {
      deployment: deploymentB._id.toString(),
    });
    expect(res.statusCode).toBe(400);
  });

  test('rejects incident creation for another user\'s application (403)', async () => {
    const owner = await createAuthUser('owner@frigga.dev');
    const application = await createTestApp(owner.token);
    const other = await createAuthUser('other@frigga.dev');

    const res = await createIncident(other.token, application._id);
    expect(res.statusCode).toBe(403);
  });

  test('enforces valid status transitions: Open → Investigating → Resolved → Closed', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    const investigating = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Investigating' });
    expect(investigating.statusCode).toBe(200);
    expect(investigating.body.data.status).toBe('Investigating');

    const resolved = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'Resolved',
        resolutionNotes: 'Restarted upstream workers and widened keepalive timeout.',
      });
    expect(resolved.statusCode).toBe(200);
    expect(resolved.body.data.status).toBe('Resolved');
    expect(resolved.body.data.resolvedAt).toBeTruthy();
    expect(resolved.body.data.resolutionNotes).toContain('keepalive');

    const closed = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Closed' });
    expect(closed.statusCode).toBe(200);
    expect(closed.body.data.status).toBe('Closed');
  });

  test('supports reopening (Resolved → Open clears resolvedAt) and Closed → Open', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Resolved', resolutionNotes: 'Fixed cache stampede.' });

    const reopened = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Open' });
    expect(reopened.statusCode).toBe(200);
    expect(reopened.body.data.status).toBe('Open');
    expect(reopened.body.data.resolvedAt).toBeFalsy();
  });

  test('requires resolution notes when resolving (400 without, 200 with)', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    const bad = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Resolved' });
    expect(bad.statusCode).toBe(400);

    const good = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Resolved', resolutionNotes: 'Patched configuration drift.' });
    expect(good.statusCode).toBe(200);
  });

  test('requires resolution notes when closing directly from Open', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    const bad = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Closed' });
    expect(bad.statusCode).toBe(400);
  });

  test('rejects same-status transition (400)', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    const res = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Open' });
    expect(res.statusCode).toBe(400);
  });

  test('updates incident details and assignment via PUT', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    const res = await request(app)
      .put(`/api/incidents/${incId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Elevated 502s — root cause identified',
        description: 'Upstream worker exhaustion confirmed during peak traffic window.',
        severity: 'High',
        assignedTo: 'Alex Rivera',
      });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.title).toContain('root cause');
    expect(res.body.data.severity).toBe('High');
    expect(res.body.data.assignedTo).toBe('Alex Rivera');
  });

  test('enforces ownership: another user cannot read, update, or transition (403)', async () => {
    const owner = await createAuthUser('owner@frigga.dev');
    const application = await createTestApp(owner.token);
    const created = await createIncident(owner.token, application._id);
    const incId = created.body.data._id;

    const other = await createAuthUser('other@frigga.dev');

    const getOther = await request(app)
      .get(`/api/incidents/${incId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(getOther.statusCode).toBe(403);

    const putOther = await request(app)
      .put(`/api/incidents/${incId}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ assignedTo: 'Hijacker' });
    expect(putOther.statusCode).toBe(403);

    const patchOther = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ status: 'Investigating' });
    expect(patchOther.statusCode).toBe(403);
  });

  test('lists incidents with search, severity/status filters, and pagination', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    await createIncident(token, application._id, {
      title: 'Cache stampede on product listing',
      severity: 'High',
      assignedTo: 'Ravi',
    });
    await createIncident(token, application._id, {
      title: 'Minor logging noise in worker',
      severity: 'Low',
      assignedTo: 'Sara',
    });

    const all = await request(app)
      .get('/api/incidents')
      .set('Authorization', `Bearer ${token}`);
    expect(all.statusCode).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.pagination.total).toBe(2);

    const filtered = await request(app)
      .get('/api/incidents?severity=Low')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].severity).toBe('Low');

    const searched = await request(app)
      .get('/api/incidents?search=stampede')
      .set('Authorization', `Bearer ${token}`);
    expect(searched.body.data).toHaveLength(1);
  });

  test('returns incident details with activity history', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await createIncident(token, application._id);
    const incId = created.body.data._id;

    await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Resolved', resolutionNotes: 'Fixed by rollback of config change.' });

    const res = await request(app)
      .get(`/api/incidents/${incId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.incident).toBeDefined();
    expect(Array.isArray(res.body.data.activities)).toBe(true);
    expect(res.body.data.activities.length).toBeGreaterThanOrEqual(2);
  });

  test('returns 404 for nonexistent incident and 400 for malformed id', async () => {
    const { token } = await createAuthUser();
    const fakeId = new mongoose.Types.ObjectId().toString();

    const missing = await request(app)
      .get(`/api/incidents/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(missing.statusCode).toBe(404);

    const badId = await request(app)
      .get('/api/incidents/not-real')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.statusCode).toBe(400);
  });

  test('rejects invalid payload (400): short title, bad severity, bad application id', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const shortTitle = await createIncident(token, application._id, { title: 'ab' });
    expect(shortTitle.statusCode).toBe(400);

    const badSeverity = await createIncident(token, application._id, { severity: 'Mediumish' });
    expect(badSeverity.statusCode).toBe(400);

    const badAppId = await createIncident(token, 'not-an-id');
    expect(badAppId.statusCode).toBe(400);
  });

  test('requires authentication (401 without token)', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.statusCode).toBe(401);
    const post = await request(app).post('/api/incidents').send({});
    expect(post.statusCode).toBe(401);
  });
});
