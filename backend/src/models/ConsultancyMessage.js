import mongoose from "mongoose";

const consultancyMessageSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ConsultationBooking",
      required: true,
      index: true,
    },
    consultantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Consultant",
      required: true,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderName: { type: String, trim: true, default: "" },
    senderRole: {
      type: String,
      enum: ["client", "consultant", "admin"],
      required: true,
    },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true }
);

consultancyMessageSchema.index({ bookingId: 1, createdAt: 1 });
consultancyMessageSchema.index({ bookingId: 1, senderId: 1, isRead: 1 });

export const ConsultancyMessage = mongoose.model("ConsultancyMessage", consultancyMessageSchema);
