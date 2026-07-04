const mongoose = require('mongoose');
const User = require('../src/models/User');
const Course = require('../src/models/Course');
const Enrollment = require('../src/models/Enrollment');
const Review = require('../src/models/Review');

/**
 * Connect mongoose to the URI set by Jest's globalSetup (in-memory MongoDB).
 * Called from each test file's beforeAll.
 */
async function connectDatabase() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
  }
  // Ensure all unique/compound indexes exist before tests run — without this,
  // a second enrollment can sneak in before the partial unique index is built.
  // syncIndexes drops stray indexes and creates missing ones.
  await Promise.all([
    User.syncIndexes(),
    Course.syncIndexes(),
    Enrollment.syncIndexes(),
    Review.syncIndexes(),
  ]);
}

/**
 * Drop all collections between tests so each test starts from a clean slate.
 * Using `deleteMany` per-collection (instead of `dropDatabase`) keeps the
 * connection open, which is faster.
 */
async function clearDatabase() {
  const collections = [User, Course, Enrollment, Review];
  await Promise.all(collections.map((m) => m.deleteMany({})));
}

async function disconnectDatabase() {
  await mongoose.disconnect();
}

/**
 * Create a user and return { user, accessToken } — handy for authenticated
 * requests in tests.
 */
async function createUserAndToken({
  name = 'Test User',
  email = `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`,
  password = 'Password123',
  role = 'student',
} = {}) {
  const user = await User.create({ name, email, password, role });
  // Issue a real access token so tests exercise the actual JWT path.
  const { signAccessToken } = require('../src/utils/jwt');
  const accessToken = signAccessToken(user);
  return { user, accessToken };
}

/** Create a course directly (bypassing the API). */
async function createCourse(overrides = {}) {
  const instructorId = overrides.instructorId || (await createUserAndToken({ role: 'instructor' })).user.id;
  return Course.create({
    title: `Test Course ${Date.now()}`,
    description: 'A test course description',
    price: 49.99,
    instructorId,
    capacity: 10,
    category: 'programming',
    startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    isActive: true,
    ...overrides,
  });
}

module.exports = {
  connectDatabase,
  clearDatabase,
  disconnectDatabase,
  createUserAndToken,
  createCourse,
};
