const request = require('supertest');
const app = require('../src/app');
const {
  connectDatabase,
  clearDatabase,
  disconnectDatabase,
  createUserAndToken,
  createCourse,
} = require('./helpers');
const Course = require('../src/models/Course');
const Enrollment = require('../src/models/Enrollment');

beforeAll(async () => {
  await connectDatabase();
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

async function enrollStudent(courseId, accessToken) {
  return request(app)
    .post('/api/enrollments')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ courseId: String(courseId) });
}

describe('Enrollments API', () => {
  test('14. student enrolls successfully; course.enrolledCount increments', async () => {
    const course = await createCourse({ capacity: 5 });
    const { accessToken } = await createUserAndToken({
      role: 'student',
      email: `enroll-${Date.now()}@example.com`,
    });

    const res = await enrollStudent(course._id, accessToken);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('confirmed');

    const refreshed = await Course.findById(course._id);
    expect(refreshed.enrolledCount).toBe(1);
  });

  test('15. prevents double enrollment with 409', async () => {
    const course = await createCourse({ capacity: 5 });
    const { accessToken } = await createUserAndToken({
      role: 'student',
      email: `dup-${Date.now()}@example.com`,
    });

    const first = await enrollStudent(course._id, accessToken);
    expect(first.status).toBe(201);

    const second = await enrollStudent(course._id, accessToken);
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('CONFLICT');

    // enrolledCount should still be 1, not 2.
    const refreshed = await Course.findById(course._id);
    expect(refreshed.enrolledCount).toBe(1);
  });

  test('16. prevents overbooking at capacity — atomic check, no race', async () => {
    // Capacity of 1 — only one student should be able to enroll.
    const course = await createCourse({ capacity: 1 });

    // Fire several concurrent enrollment requests.
    const students = await Promise.all(
      [1, 2, 3, 4, 5].map((i) =>
        createUserAndToken({
          role: 'student',
          email: `race-${i}-${Date.now()}@example.com`,
        })
      )
    );

    const results = await Promise.all(
      students.map((s) => enrollStudent(course._id, s.accessToken))
    );

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(4);

    // Final enrolledCount must equal capacity exactly.
    const refreshed = await Course.findById(course._id);
    expect(refreshed.enrolledCount).toBe(1);
    expect(refreshed.enrolledCount).toBeLessThanOrEqual(refreshed.capacity);
  });

  test('17. /api/enrollments/me returns only the current user enrollments', async () => {
    const course = await createCourse();
    const { user, accessToken } = await createUserAndToken({
      role: 'student',
      email: `me-enr-${Date.now()}@example.com`,
    });

    await Enrollment.create({
      userId: user._id,
      courseId: course._id,
      status: 'confirmed',
      paymentStatus: 'unpaid',
    });

    // Another user's enrollment should NOT show up.
    const other = await createUserAndToken({
      role: 'student',
      email: `other-${Date.now()}@example.com`,
    });
    await Enrollment.create({
      userId: other.user._id,
      courseId: course._id,
      status: 'confirmed',
      paymentStatus: 'unpaid',
    });

    const res = await request(app)
      .get('/api/enrollments/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(String(res.body.data[0].userId)).toBe(String(user._id));
  });

  test('18. admin updates enrollment status; capacity stays in sync', async () => {
    const course = await createCourse({ capacity: 2 });
    const { user } = await createUserAndToken({
      role: 'student',
      email: `admin-enr-${Date.now()}@example.com`,
    });
    const enrollment = await Enrollment.create({
      userId: user._id,
      courseId: course._id,
      status: 'confirmed',
      paymentStatus: 'unpaid',
    });
    await Course.findByIdAndUpdate(course._id, { $inc: { enrolledCount: 1 } });

    const { accessToken } = await createUserAndToken({
      role: 'admin',
      email: `admin-2-${Date.now()}@example.com`,
    });

    // Cancel — should decrement enrolledCount.
    const cancelRes = await request(app)
      .patch(`/api/enrollments/${enrollment._id}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'cancelled', paymentStatus: 'unpaid' });
    expect(cancelRes.status).toBe(200);

    let refreshed = await Course.findById(course._id);
    expect(refreshed.enrolledCount).toBe(0);

    // Re-confirm — should increment enrolledCount back to 1.
    const reconfirmRes = await request(app)
      .patch(`/api/enrollments/${enrollment._id}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'confirmed' });
    expect(reconfirmRes.status).toBe(200);

    refreshed = await Course.findById(course._id);
    expect(refreshed.enrolledCount).toBe(1);
  });

  test('19. non-admin cannot update enrollment status (RBAC)', async () => {
    const course = await createCourse();
    const { user, accessToken } = await createUserAndToken({
      role: 'student',
      email: `non-admin-${Date.now()}@example.com`,
    });
    const enrollment = await Enrollment.create({
      userId: user._id,
      courseId: course._id,
      status: 'confirmed',
    });

    const res = await request(app)
      .patch(`/api/enrollments/${enrollment._id}/status`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(403);
  });
});
