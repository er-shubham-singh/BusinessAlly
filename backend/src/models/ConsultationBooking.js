import mongoose from "mongoose";

const consultationBookingSchema = new mongoose.Schema(
  {
    consultantId: { type: mongoose.Schema.Types.ObjectId, ref: "Consultant", required: true },
    consultantUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    slotId: { type: mongoose.Schema.Types.ObjectId, required: true },
    scheduledStart: { type: Date, required: true },
    scheduledEnd: { type: Date, required: true },
    platform: { type: String, enum: ["google_meet", "zoom"], default: "google_meet" },
    meetingUrl: { type: String, default: "" },
    calendarUrl: { type: String, default: "" },
    meetingProviderNote: { type: String, default: "" },
    agenda: { type: String, default: "" },
    hours: { type: Number, default: 1 },
    amountInr: { type: Number, required: true },
    commissionPct: { type: Number, default: 20 },
    commissionInr: { type: Number, default: 0 },
    payoutInr: { type: Number, default: 0 },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", default: null },
    status: {
      type: String,
      enum: ["confirmed", "completed", "cancelled", "refunded"],
      default: "confirmed",
    },
    reminder30mSent: { type: Boolean, default: false },
    reminder5mSent: { type: Boolean, default: false },
    reminder1mSent: { type: Boolean, default: false },
    chatEmailSentClient: { type: Number, default: 0 },
    chatEmailSentConsultant: { type: Number, default: 0 },
    chatLastEmailClientAt: { type: Date, default: null },
    chatLastEmailConsultantAt: { type: Date, default: null },
    linkGeneratedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

consultationBookingSchema.index({ status: 1, scheduledStart: 1 });
consultationBookingSchema.index({ clientId: 1, createdAt: -1 });
consultationBookingSchema.index({ consultantId: 1, createdAt: -1 });

export const ConsultationBooking = mongoose.model("ConsultationBooking", consultationBookingSchema);
