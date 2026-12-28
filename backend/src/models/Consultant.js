import mongoose from "mongoose";

const timeSlotSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    startISO: { type: Date, required: true },
    endISO: { type: Date, required: true },
    allowedPlatform: {
      type: String,
      enum: ["google_meet", "zoom", "both"],
      default: "google_meet",
    },
    isBooked: { type: Boolean, default: false },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "ConsultationBooking", default: null },
  },
  { _id: true }
);

const certificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    issuer: { type: String, default: "" },
    year: { type: String, default: "" },
    credentialUrl: { type: String, default: "" },
  },
  { _id: false }
);

const consultantSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    headline: { type: String, default: "", trim: true },
    expertiseField: { type: String, required: true, trim: true },
    currentRole: { type: String, default: "", trim: true },
    company: { type: String, default: "", trim: true },
    skills: [{ type: String }],
    industriesServed: [{ type: String }],
    experienceYears: { type: Number, default: 5 },
    education: { type: String, default: "" },
    educationHistory: [
      {
        degree: { type: String, default: "" },
        institution: { type: String, default: "" },
        fieldOfStudy: { type: String, default: "" },
        graduationYear: { type: String, default: "" },
      },
    ],
    workExperience: [
      {
        title: { type: String, default: "" },
        company: { type: String, default: "" },
        startYear: { type: String, default: "" },
        endYear: { type: String, default: "Present" },
        description: { type: String, default: "" },
      },
    ],
    certifications: [certificationSchema],
    bio: { type: String, default: "" },
    highlights: { type: String, default: "" },
    websiteUrl: { type: String, default: "" },
    portfolioUrl: { type: String, default: "" },
    timezone: { type: String, default: "IST (UTC+5:30)" },
    hourlyFeeInr: { type: Number, required: true, default: 2500 },
    minHours: { type: Number, default: 1 },
    responseTime: { type: String, default: "Within 24 hrs" },
    consultationModes: [{ type: String }], // Google Meet, Zoom, Phone, Async Review
    availability: {
      type: String,
      enum: ["Available", "Limited", "Unavailable"],
      default: "Limited",
    },
    timeSlots: [timeSlotSchema],
    // Privacy-locked fields (masked server-side unless client completed payment)
    email: { type: String, default: "", lowercase: true, trim: true },
    phone: { type: String, default: "" },
    whatsapp: { type: String, default: "" },
    linkedinUrl: { type: String, default: "" },
    meetingBaseUrl: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    city: { type: String, default: "Mumbai" },
    languages: [{ type: String }],
    rating: { type: Number, default: 4.8, min: 0, max: 5 },
    reviewsCount: { type: Number, default: 0 },
    sessionsCompleted: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["draft", "pending", "active", "rejected", "inactive"],
      default: "pending",
    },
    rejectionReason: { type: String, default: "" },
    submittedForApprovalAt: { type: Date, default: null },
    approvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

consultantSchema.index({ status: 1, expertiseField: 1, availability: 1, hourlyFeeInr: 1 });
consultantSchema.index({ name: "text", headline: "text", bio: "text", expertiseField: "text", skills: "text" });

export const Consultant = mongoose.model("Consultant", consultantSchema);
