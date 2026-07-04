const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
      default: 0,
    },
    instructorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Instructor is required'],
      index: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      max: [10000, 'Capacity cannot exceed 10000'],
    },
    enrolledCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      lowercase: true,
      index: true,
      enum: {
        // Free-form-ish but constrained so filtering stays predictable.
        values: [
          'programming',
          'design',
          'business',
          'marketing',
          'data-science',
          'languages',
          'music',
          'photography',
          'other',
        ],
        message: 'Unknown category',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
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
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// One instructor cannot have two courses with the same title.
courseSchema.index({ instructorId: 1, title: 1 }, { unique: true });
// Compound index for the listing endpoint's common filter+sort pattern.
courseSchema.index({ category: 1, isActive: 1, createdAt: -1 });
// Single compound text index for title+description search (MongoDB allows
// only ONE text index per collection).
courseSchema.index({ title: 'text', description: 'text' });

/** Virtual for remaining seats. */
courseSchema.virtual('seatsLeft').get(function seatsLeft() {
  return Math.max(0, this.capacity - this.enrolledCount);
});

const Course = mongoose.model('Course', courseSchema);

module.exports = Course;
