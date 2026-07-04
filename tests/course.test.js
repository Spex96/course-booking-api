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

beforeAll(async () => {
  await connectDatabase();
});

afterEach(async () => {
  await clearDatabase();
});

afterAll(async () => {
  await disconnectDatabase();
});

async function instructorToken() {
  const { user, accessToken } = await createUserAndToken({ role: 'instructor', email: `instr-${Date.now()}@example.com` });
  return { user, accessToken };
}

async function studentToken() {
  const { user, accessToken } = await createUserAndToken({ role: 'student', email: `stu-${Date.now()}@example.com` });
  return { user, accessToken };
}

describe('Courses API', () => {
  test('9. instructor can create a course; student cannot (RBAC)', async () => {
    const { accessToken } = await instructorToken();
    const student = await studentToken();

    const payload = {
      title: 'Intro to Node.js',
      description: 'Learn Node from scratch',
      price: 49.99,
      capacity: 20,
      category: 'programming',
      startDate: new Date(Date.now() + 7 * 86400000).toISOString(),
    };

    // Instructor succeeds.
    const ok = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(payload);
    expect(ok.status).toBe(201);
    expect(ok.body.data.title).toBe('Intro to Node.js');
    expect(ok.body.data.seatsLeft).toBe(20);

    // Student is forbidden.
    const forbidden = await request(app)
      .post('/api/courses')
      .set('Authorization', `Bearer ${student.accessToken}`)
      .send(payload);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');
  });

  test('10. lists courses with pagination + filtering + search', async () => {
    const { user } = await instructorToken();
    await Course.create([
      { title: 'Learn React', description: 'Frontend', price: 30, instructorId: user._id, capacity: 10, category: 'programming', startDate: new Date() },
      { title: 'Learn Vue', description: 'Frontend', price: 20, instructorId: user._id, capacity: 10, category: 'programming', startDate: new Date() },
      { title: 'Piano Basics', description: 'Music', price: 50, instructorId: user._id, capacity: 10, category: 'music', startDate: new Date() },
    ]);

    // Pagination.
    const page1 = await request(app).get('/api/courses?page=1&limit=2');
    expect(page1.status).toBe(200);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta.pagination.total).toBe(3);
    expect(page1.body.meta.pagination.totalPages).toBe(2);
    expect(page1.body.meta.pagination.hasNextPage).toBe(true);

    // Filtering by category.
    const music = await request(app).get('/api/courses?category=music');
    expect(music.body.data).toHaveLength(1);
    expect(music.body.data[0].title).toBe('Piano Basics');

    // Search by title.
    const search = await request(app).get('/api/courses?search=react');
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].title).toBe('Learn React');
  });

  test('11. owner instructor can update; other instructor cannot', async () => {
    const course = await createCourse({ title: 'Original Title' });
    const other = await instructorToken();

    // Other instructor cannot update.
    const forbidden = await request(app)
      .put(`/api/courses/${course._id}`)
      .set('Authorization', `Bearer ${other.accessToken}`)
      .send({ title: 'Hacked Title' });
    expect(forbidden.status).toBe(403);

    // Owner instructor (the one createCourse bootstrapped) — we need their token.
    // We'll fetch the instructor from the course and sign a token manually.
    const { signAccessToken } = require('../src/utils/jwt');
    const User = require('../src/models/User');
    const owner = await User.findById(course.instructorId);
    const ownerToken = signAccessToken(owner);

    const ok = await request(app)
      .put(`/api/courses/${course._id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'Updated Title' });
    expect(ok.status).toBe(200);
    expect(ok.body.data.title).toBe('Updated Title');
  });

  test('12. admin can delete any course', async () => {
    const course = await createCourse();
    const { accessToken } = await createUserAndToken({ role: 'admin', email: `admin-${Date.now()}@example.com` });

    const res = await request(app)
      .delete(`/api/courses/${course._id}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.success).toBe(true);

    const gone = await request(app).get(`/api/courses/${course._id}`);
    expect(gone.status).toBe(404);
  });

  test('13. course not found returns 404 with proper error code', async () => {
    const fakeId = '507f1f77bcf86cd799439011';
    const res = await request(app).get(`/api/courses/${fakeId}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
