const request = require('supertest');
const app = require('../src/app');
const { connectDatabase, clearDatabase, disconnectDatabase } = require('./helpers');
const User = require('../src/models/User');

beforeAll(async () => {
  await connectDatabase();
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('Auth API', () => {
  describe('POST /api/auth/register', () => {
    test('1. registers a new student and returns tokens', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Ada Lovelace',
        email: 'ada@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('accessToken');
      expect(res.body.data).toHaveProperty('refreshToken');
      expect(res.body.data.user.email).toBe('ada@example.com');
      expect(res.body.data.user.role).toBe('student');
      // Password must never be exposed.
      expect(res.body.data.user).not.toHaveProperty('password');
      // Refresh token should also be set as an httpOnly cookie.
      expect(res.headers['set-cookie']).toBeDefined();
      expect(res.headers['set-cookie'][0]).toMatch(/refreshToken=/);
      expect(res.headers['set-cookie'][0]).toMatch(/httponly/i);
    });

    test('2. rejects duplicate email with 409', async () => {
      await User.create({
        name: 'Existing',
        email: 'dup@example.com',
        password: 'Password123',
        role: 'student',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'New User',
        email: 'dup@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    test('3. rejects weak password with 400 validation error', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Weak',
        email: 'weak@example.com',
        password: 'short', // too short and missing number
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/auth/login', () => {
    test('4. logs in with valid credentials', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'login@example.com',
        password: 'Password123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'Password123',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe('login@example.com');
    });

    test('5. rejects wrong password with 401 (no user enumeration)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'wrong@example.com',
        password: 'Password123',
      });

      const res = await request(app).post('/api/auth/login').send({
        email: 'wrong@example.com',
        password: 'WrongPassword123',
      });

      expect(res.status).toBe(401);
      expect(res.body.error.message).toBe('Invalid email or password');
    });
  });

  describe('POST /api/auth/refresh', () => {
    test('6. rotates refresh token — old token invalidated', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Refresh User',
        email: 'refresh@example.com',
        password: 'Password123',
      });
      const oldRefresh = reg.body.data.refreshToken;

      // First refresh succeeds and returns a NEW token.
      const r1 = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
      expect(r1.status).toBe(200);
      expect(r1.body.data.refreshToken).not.toBe(oldRefresh);

      // Replaying the old token now fails — rotation detected.
      const r2 = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
      expect(r2.status).toBe(401);
    });
  });

  describe('GET /api/auth/me', () => {
    test('7. returns the authenticated user profile', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        name: 'Me User',
        email: 'me@example.com',
        password: 'Password123',
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${reg.body.data.accessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('me@example.com');
      expect(res.body.data).not.toHaveProperty('password');
    });

    test('8. rejects requests without a token with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });
  });
});
