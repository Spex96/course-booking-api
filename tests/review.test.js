const request = require('supertest');
const app = require('../src/app');
const {
  connectDatabase,
  clearDatabase,
  disconnectDatabase,
  createUserAndToken,
  createCourse,
} = require('./helpers');
const Enrollment = require('../src/models/Enrollment');
const Review = require('../src/models/Review');

beforeAll(async () => {
  await connectDatabase();
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

describe('Reviews API', () => {
  test('20. confirmed-enrolled student can review; non-enrolled cannot', async () => {
    const course = await createCourse();

    // Student A: confirmed enrollment.
    const studentA = await createUserAndToken({
      role: 'student',
      email: `rev-a-${Date.now()}@example.com`,
    });
    await Enrollment.create({
      userId: studentA.user._id,
      courseId: course._id,
      status: 'confirmed',
    });

    const ok = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${studentA.accessToken}`)
      .send({ rating: 5, comment: 'Excellent!' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.rating).toBe(5);

    // Student B: no enrollment — forbidden.
    const studentB = await createUserAndToken({
      role: 'student',
      email: `rev-b-${Date.now()}@example.com`,
    });
    const forbidden = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${studentB.accessToken}`)
      .send({ rating: 4 });
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  test('21. one review per user per course (409 on duplicate)', async () => {
    const course = await createCourse();
    const { user, accessToken } = await createUserAndToken({
      role: 'student',
      email: `dup-rev-${Date.now()}@example.com`,
    });
    await Enrollment.create({ userId: user._id, courseId: course._id, status: 'confirmed' });

    const first = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 4 });
    expect(first.status).toBe(201);

    const second = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 5 });
    expect(second.status).toBe(409);
  });

  test('22. list reviews returns paginated results with reviewer name', async () => {
    const course = await createCourse();
    const { user } = await createUserAndToken({
      role: 'student',
      email: `list-rev-${Date.now()}@example.com`,
    });
    await Review.create({ userId: user._id, courseId: course._id, rating: 5, comment: 'Great' });

    const res = await request(app).get(`/api/courses/${course._id}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].rating).toBe(5);
    expect(res.body.data[0].userId).toHaveProperty('name');
    expect(res.body.meta.pagination.total).toBe(1);
  });

  test('23. invalid rating (0 or 6) is rejected by Zod', async () => {
    const course = await createCourse();
    const { user, accessToken } = await createUserAndToken({
      role: 'student',
      email: `bad-rev-${Date.now()}@example.com`,
    });
    await Enrollment.create({ userId: user._id, courseId: course._id, status: 'confirmed' });

    const tooLow = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 0 });
    expect(tooLow.status).toBe(400);
    expect(tooLow.body.error.code).toBe('VALIDATION_ERROR');

    const tooHigh = await request(app)
      .post(`/api/courses/${course._id}/reviews`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 6 });
    expect(tooHigh.status).toBe(400);
  });
});
