import mongoose from "mongoose";

const lectureSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    durationMinutes: { type: Number, default: 12 },
    videoUrl: { type: String, default: "" },
    summary: { type: String, default: "" },
    isFreePreview: { type: Boolean, default: false },
    resources: [{ label: String, url: String }],
  },
  { _id: true }
);

const sectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    lectures: [lectureSchema],
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subtitle: { type: String, default: "" },
    description: { type: String, default: "" },
    category: { type: String, required: true },
    level: { type: String, enum: ["Beginner", "Intermediate", "Advanced", "All Levels"], default: "All Levels" },
    instructorName: { type: String, default: "PairWork Faculty" },
    instructorTitle: { type: String, default: "Startup Operator & Advisor" },
    priceInr: { type: Number, required: true, default: 1999 },
    originalPriceInr: { type: Number, default: 4999 },
    thumbnailUrl: { type: String, default: "" },
    syllabusUrl: { type: String, default: "" },
    syllabusPoints: [{ type: String }],
    whatYouWillLearn: [{ type: String }],
    requirements: [{ type: String }],
    sections: [sectionSchema],
    announcements: [
      {
        title: String,
        body: String,
        authorName: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    totalDurationHours: { type: Number, default: 6 },
    language: { type: String, default: "English" },
    rating: { type: Number, default: 4.8 },
    enrolledCount: { type: Number, default: 0 },
    status: { type: String, enum: ["draft", "published"], default: "published" },
    isFeatured: { type: Boolean, default: false },
    audienceTargets: [{ type: String }],
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

courseSchema.index({ status: 1, category: 1, level: 1 });
courseSchema.index(
  { title: "text", subtitle: "text", description: "text", category: "text" },
  { language_override: "textLanguage" }
);

export const Course = mongoose.model("Course", courseSchema);

const enrollmentSchema = new mongoose.Schema(
  {
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: "Course", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
    completedLectureIds: [{ type: String }],
    lastLectureId: { type: String, default: "" },
    progressPct: { type: Number, default: 0 },
    completedAt: { type: Date, default: null },
    certificateId: { type: String, default: "" },
    notes: [
      {
        lectureId: String,
        timestampSec: { type: Number, default: 0 },
        content: String,
        createdAt: { type: Date, default: Date.now },
      },
    ],
    questions: [
      {
        lectureId: String,
        title: String,
        body: String,
        authorName: String,
        replies: [
          {
            authorName: String,
            body: String,
            createdAt: { type: Date, default: Date.now },
          },
        ],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    reviewRating: { type: Number, default: 0 },
    reviewComment: { type: String, default: "" },
  },
  { timestamps: true }
);

enrollmentSchema.index({ courseId: 1, userId: 1 }, { unique: true });

export const CourseEnrollment = mongoose.model("CourseEnrollment", enrollmentSchema);
