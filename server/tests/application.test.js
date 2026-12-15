const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');
const { setupTestDB, clearTestDB, teardownTestDB } = require('./setup');
const Application = require('../models/Application');
const Deployment = require('../models/Deployment');
const Incident = require('../models/Incident');

beforeAll(async () => {
  await setupTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

async function createAuthUser(email = 'owner@frigga.dev') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Dev User',
      email,
      password: 'Password123',
      confirmPassword: 'Password123',
    });
  expect(res.statusCode).toBe(201);
  return { token: res.body.accessToken, user: res.body.user };
}

const validAppPayload = (overrides = {}) => ({
  name: 'Billing API',
  description: 'Core invoice and payment microservice',
  repositoryUrl: 'https://github.com/frigga/billing-api',
  technologies: ['Node.js', 'Express', 'MongoDB'],
  environment: 'Production',
  owner: 'Platform Team',
  status: 'Active',
  ...overrides,
});

describe('Applications API', () => {
  test('creates an application with auto-generated identifier', async () => {
    const { token } = await createAuthUser();

    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.identifier).toMatch(/^APP-[A-Z0-9]{6}$/);
    expect(res.body.data.name).toBe('Billing API');
    expect(res.body.data.status).toBe('Active');
    expect(res.body.data.environment).toBe('Production');
    expect(res.body.data.technologies).toEqual(['Node.js', 'Express', 'MongoDB']);
  });

  test('defaults status to Active when omitted', async () => {
    const { token } = await createAuthUser();
    const payload = validAppPayload();
    delete payload.status;
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    expect(res.statusCode).toBe(201);
    expect(res.body.data.status).toBe('Active');
  });

  test('rejects duplicate application name for same user (409)', async () => {
    const { token } = await createAuthUser();
    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());
    const dup = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());
    expect(dup.statusCode).toBe(409);
  });

  test('allows the same application name for a different user (isolated ownership)', async () => {
    const a = await createAuthUser('userA@frigga.dev');
    const b = await createAuthUser('userB@frigga.dev');

    const resA = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${a.token}`)
      .send(validAppPayload());
    expect(resA.statusCode).toBe(201);

    const resB = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${b.token}`)
      .send(validAppPayload());
    expect(resB.statusCode).toBe(201);
  });

  test('rejects invalid repository URL and missing fields (400)', async () => {
    const { token } = await createAuthUser();

    const badUrl = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ repositoryUrl: 'ftp://not-allowed' }));
    expect(badUrl.statusCode).toBe(400);

    const missing = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Only Name' });
    expect(missing.statusCode).toBe(400);
    expect(missing.body.success).toBe(false);
  });

  test('updates an application and returns updated fields', async () => {
    const { token } = await createAuthUser();
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());
    const appId = created.body.data._id;

    const updated = await request(app)
      .put(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${token}`)
      .send(
        validAppPayload({
          name: 'Billing API v2',
          description: 'Updated description',
          environment: 'Staging',
          status: 'Maintenance',
          technologies: ['Node.js', 'Redis'],
        }),
      );

    expect(updated.statusCode).toBe(200);
    expect(updated.body.data.name).toBe('Billing API v2');
    expect(updated.body.data.environment).toBe('Staging');
    expect(updated.body.data.status).toBe('Maintenance');
  });

  test('updates via PUT rejects duplicate name of a sibling application (409)', async () => {
    const { token } = await createAuthUser();
    const first = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ name: 'First App' }));
    const second = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ name: 'Second App' }));

    // Rename second -> "First App" must fail
    const res = await request(app)
      .put(`/api/applications/${second.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ name: 'First App' }));
    expect(res.statusCode).toBe(409);
    expect(first.body.data.name).toBe('First App');
  });

  test('enforces ownership isolation: other user cannot read, update, or delete (403)', async () => {
    const owner = await createAuthUser('owner@frigga.dev');
    const other = await createAuthUser('other@frigga.dev');

    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(validAppPayload());
    const appId = created.body.data._id;

    const getOther = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(getOther.statusCode).toBe(403);

    const putOther = await request(app)
      .put(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${other.token}`)
      .send(validAppPayload({ name: 'Hijacked' }));
    expect(putOther.statusCode).toBe(403);

    const delOther = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(delOther.statusCode).toBe(403);
  });

  test('returns 404 for a valid-but-nonexistent application id', async () => {
    const { token } = await createAuthUser();
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/applications/${fakeId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(404);
  });

  test('returns 400 for a malformed application id', async () => {
    const { token } = await createAuthUser();
    const res = await request(app)
      .get('/api/applications/not-an-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(400);
  });

  test('lists, searches, filters, and enriches counts', async () => {
    const { token } = await createAuthUser();
    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ name: 'Alpha Service', environment: 'Production' }));
    await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload({ name: 'Beta Service', environment: 'Staging' }));

    const all = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${token}`);
    expect(all.statusCode).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.data[0].deploymentCount).toBeDefined();
    expect(all.body.data[0].openIncidentCount).toBeDefined();
    expect(all.body.pagination.total).toBe(2);

    const search = await request(app)
      .get('/api/applications?search=Alpha')
      .set('Authorization', `Bearer ${token}`);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].name).toBe('Alpha Service');

    const filter = await request(app)
      .get('/api/applications?environment=Staging')
      .set('Authorization', `Bearer ${token}`);
    expect(filter.body.data).toHaveLength(1);
    expect(filter.body.data[0].name).toBe('Beta Service');
  });

  test('deletes application and cascades deployments and incidents', async () => {
    const { token, user } = await createAuthUser();
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());
    const appId = created.body.data._id;

    // Seed a deployment + incident directly to verify cascade
    const dep = await Deployment.create({
      application: appId,
      user: new mongoose.Types.ObjectId(user._id),
      version: 'v1.0.0',
      environment: 'Production',
      branch: 'main',
      commitId: 'abcd1234',
      status: 'Pending',
    });
    const inc = await Incident.create({
      title: 'Cascade test incident',
      description: 'Should be removed with the application',
      application: appId,
      severity: 'High',
      status: 'Open',
      createdBy: new mongoose.Types.ObjectId(user._id),
    });

    const del = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.statusCode).toBe(200);

    expect(await Application.findById(appId)).toBeNull();
    expect(await Deployment.findById(dep._id)).toBeNull();
    expect(await Incident.findById(inc._id)).toBeNull();

    // Subsequent GET returns 404
    const after = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(after.statusCode).toBe(404);
  });

  test('returns details including deployments, incidents, and activities', async () => {
    const { token } = await createAuthUser();
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${token}`)
      .send(validAppPayload());
    const appId = created.body.data._id;

    const res = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.application).toBeDefined();
    expect(Array.isArray(res.body.data.deployments)).toBe(true);
    expect(Array.isArray(res.body.data.incidents)).toBe(true);
    expect(Array.isArray(res.body.data.activities)).toBe(true);
  });

  test('requires authentication (401 without token)', async () => {
    const res = await request(app).get('/api/applications');
    expect(res.statusCode).toBe(401);

    const post = await request(app).post('/api/applications').send(validAppPayload());
    expect(post.statusCode).toBe(401);
  });
});
