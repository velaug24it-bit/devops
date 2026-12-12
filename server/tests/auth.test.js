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

describe('Authentication API', () => {
  const validUser = {
    name: 'Aarav Sharma',
    email: 'aarav@frigga.dev',
    password: 'Password123',
    confirmPassword: 'Password123',
  };

  test('1. Registers a new user and sets HttpOnly refresh cookie without exposing passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send(validUser);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.user.email).toBe('aarav@frigga.dev');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();
    expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
  });

  test('2. Rejects mismatched confirmPassword and duplicate email registration', async () => {
    const mismatch = await request(app).post('/api/auth/register').send({
      ...validUser,
      confirmPassword: 'DifferentPassword123',
    });
    expect(mismatch.statusCode).toBe(400);

    await request(app).post('/api/auth/register').send(validUser);
    const duplicate = await request(app).post('/api/auth/register').send(validUser);
    expect(duplicate.statusCode).toBe(409);
  });

  test('3. Logs in with valid credentials and rejects invalid password', async () => {
    await request(app).post('/api/auth/register').send(validUser);

    const loginOk = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: validUser.password,
    });
    expect(loginOk.statusCode).toBe(200);
    expect(loginOk.body.accessToken).toBeDefined();
    expect(loginOk.body.user.passwordHash).toBeUndefined();

    const loginBad = await request(app).post('/api/auth/login').send({
      email: validUser.email,
      password: 'WrongPassword123',
    });
    expect(loginBad.statusCode).toBe(401);
  });

  test('4. Protects /api/auth/me and refreshes token using HttpOnly cookie', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.statusCode).toBe(401);

    const reg = await request(app).post('/api/auth/register').send(validUser);
    const token = reg.body.accessToken;
    const cookies = reg.headers['set-cookie'];

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body.user.email).toBe(validUser.email);

    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', cookies);
    expect(refreshRes.statusCode).toBe(200);
    expect(refreshRes.body.accessToken).toBeDefined();

    const logoutRes = await request(app).post('/api/auth/logout');
    expect(logoutRes.statusCode).toBe(200);
  });
});
