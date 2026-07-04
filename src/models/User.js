const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email'],
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      // Never selected by default — must be explicitly requested via .select('+password')
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'instructor', 'admin'],
        message: 'Role must be one of: student, instructor, admin',
      },
      default: 'student',
      index: true,
    },
    // Refresh-token allowlist. Each entry is a jti (JWT ID) we've issued.
    // On logout / refresh-rotation we remove the jti, invalidating the token.
    refreshTokens: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        delete ret.refreshTokens;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

/**
 * Hash password before saving. We use a pre-save hook (not a setter) so that
 * unchanged passwords aren't re-hashed on every save.
 */
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
  return next();
});

/** Constant-time password comparison. */
userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.addRefreshToken = function addRefreshToken(jti) {
  if (!Array.isArray(this.refreshTokens)) this.refreshTokens = [];
  if (!this.refreshTokens.includes(jti)) {
    this.refreshTokens.push(jti);
  }
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.removeRefreshToken = function removeRefreshToken(jti) {
  if (!Array.isArray(this.refreshTokens)) this.refreshTokens = [];
  this.refreshTokens = this.refreshTokens.filter((t) => t !== jti);
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.clearRefreshTokens = function clearRefreshTokens() {
  this.refreshTokens = [];
  return this.save({ validateBeforeSave: false });
};

const User = mongoose.model('User', userSchema);

module.exports = User;
