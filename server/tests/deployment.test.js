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

async function createTestApp(token, name = 'Auth Gateway', overrides = {}) {
  const res = await request(app)
    .post('/api/applications')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name,
      description: 'Centralized OAuth2 and JWT service',
      repositoryUrl: 'https://github.com/frigga/auth-gateway',
      technologies: ['Node.js', 'Redis'],
      environment: 'Production',
      owner: 'Security Team',
      ...overrides,
    });
  expect(res.statusCode).toBe(201);
  return res.body.data;
}

const validDeploymentPayload = (appId, overrides = {}) => ({
  application: appId.toString(),
  version: 'v2.4.0',
  environment: 'Production',
  branch: 'main',
  commitId: 'a1b2c3d4',
  notes: 'Release notes',
  ...overrides,
});

describe('Deployments API', () => {
  test('creates a deployment in Pending state and populates application + user', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));

    expect(res.statusCode).toBe(201);
    expect(res.body.data.status).toBe('Pending');
    expect(res.body.data.application.name).toBe('Auth Gateway');
    expect(res.body.data.user.email).toBe('dev@frigga.dev');
    expect(res.body.data.startedAt).toBeFalsy();
    expect(res.body.data.completedAt).toBeFalsy();
  });

  test('forces Pending status even if a different status is supplied in body', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id, { status: 'Successful' }));

    expect(res.statusCode).toBe(201);
    expect(res.body.data.status).toBe('Pending');
  });

  test('rejects deployment creation for another user\'s application (403)', async () => {
    const owner = await createAuthUser('owner@frigga.dev');
    const application = await createTestApp(owner.token);
    const other = await createAuthUser('other@frigga.dev');

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${other.token}`)
      .send(validDeploymentPayload(application._id));

    expect(res.statusCode).toBe(403);
  });

  test('returns 404 for deployment creation against a nonexistent application', async () => {
    const { token } = await createAuthUser();
    const fakeId = new mongoose.Types.ObjectId().toString();

    const res = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(fakeId));

    expect(res.statusCode).toBe(404);
  });

  test('rejects invalid payload (empty version, bad environment) with 400', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const badVersion = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id, { version: '' }));
    expect(badVersion.statusCode).toBe(400);

    const badEnv = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id, { environment: 'Moon' }));
    expect(badEnv.statusCode).toBe(400);
  });

  test('enforces state machine: Pending → Running → Successful, with timestamps', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    const running = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });
    expect(running.statusCode).toBe(200);
    expect(running.body.data.status).toBe('Running');
    expect(running.body.data.startedAt).toBeTruthy();
    expect(running.body.data.completedAt).toBeFalsy();

    const successful = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });
    expect(successful.statusCode).toBe(200);
    expect(successful.body.data.status).toBe('Successful');
    expect(successful.body.data.completedAt).toBeTruthy();

    // Successful → Rolled Back is a valid terminal recovery path
    const rolledBack = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Rolled Back' });
    expect(rolledBack.statusCode).toBe(200);
    expect(rolledBack.body.data.status).toBe('Rolled Back');
  });

  test('enforces state machine: Running → Failed', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });

    const failed = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Failed' });
    expect(failed.statusCode).toBe(200);
    expect(failed.body.data.status).toBe('Failed');
    expect(failed.body.data.completedAt).toBeTruthy();
  });

  test('rejects invalid transitions: Pending → Successful, Pending → Failed, same-status', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    const skipToSuccess = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });
    expect(skipToSuccess.statusCode).toBe(400);

    const skipToFailed = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Failed' });
    expect(skipToFailed.statusCode).toBe(400);

    const sameStatus = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Pending' });
    expect(sameStatus.statusCode).toBe(400);
  });

  test('rejects transitions out of terminal Rolled Back', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });
    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });
    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Rolled Back' });

    const fromTerminal = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });
    expect(fromTerminal.statusCode).toBe(400);
  });

  test('blocks deletion of a Running deployment but allows deletion of a Pending one', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);

    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });

    const blocked = await request(app)
      .delete(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(blocked.statusCode).toBe(400);

    // Complete the deployment, then deletion works
    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Successful' });

    const ok = await request(app)
      .delete(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(ok.statusCode).toBe(200);

    const gone = await request(app)
      .get(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(gone.statusCode).toBe(404);
  });

  test('allows deleting a Pending deployment directly', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    const del = await request(app)
      .delete(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.statusCode).toBe(200);
  });

  test('enforces ownership: other user cannot read, transition, or delete (403)', async () => {
    const owner = await createAuthUser('owner@frigga.dev');
    const application = await createTestApp(owner.token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    const other = await createAuthUser('other@frigga.dev');

    const getOther = await request(app)
      .get(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(getOther.statusCode).toBe(403);

    const patchOther = await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${other.token}`)
      .send({ status: 'Running' });
    expect(patchOther.statusCode).toBe(403);

    const delOther = await request(app)
      .delete(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(delOther.statusCode).toBe(403);
  });

  test('lists deployments with search, filter, and pagination', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id, { version: 'v1.0.0', environment: 'Development' }));
    await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id, { version: 'v2.0.0', environment: 'Production' }));

    const all = await request(app)
      .get('/api/deployments')
      .set('Authorization', `Bearer ${token}`);
    expect(all.statusCode).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.pagination.total).toBe(2);

    const filtered = await request(app)
      .get('/api/deployments?environment=Production')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].version).toBe('v2.0.0');

    const searched = await request(app)
      .get('/api/deployments?search=v1.0.0')
      .set('Authorization', `Bearer ${token}`);
    expect(searched.body.data).toHaveLength(1);
  });

  test('returns deployment details with activity history', async () => {
    const { token } = await createAuthUser();
    const application = await createTestApp(token);
    const created = await request(app)
      .post('/api/deployments')
      .set('Authorization', `Bearer ${token}`)
      .send(validDeploymentPayload(application._id));
    const depId = created.body.data._id;

    await request(app)
      .patch(`/api/deployments/${depId}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'Running' });

    const res = await request(app)
      .get(`/api/deployments/${depId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.deployment).toBeDefined();
    expect(res.body.data.activities.length).toBeGreaterThanOrEqual(2); // created + started
  });

  test('returns 404 for nonexistent deployment and 400 for malformed id', async () => {
    const { token } = await createAuthUser();
    const fakeId = new mongoose.Types.ObjectId().toString();

    const missing = await request(app)
      .get(`/api/deployments/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(missing.statusCode).toBe(404);

    const badId = await request(app)
      .get('/api/deployments/not-an-id')
      .set('Authorization', `Bearer ${token}`);
    expect(badId.statusCode).toBe(400);
  });

  test('requires authentication (401 without token)', async () => {
    const res = await request(app).get('/api/deployments');
    expect(res.statusCode).toBe(401);
    const post = await request(app).post('/api/deployments').send({});
    expect(post.statusCode).toBe(401);
  });
});
