import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    summary: { type: String, default: "" },
    description: { type: String, default: "" },
    eventType: { type: String, default: "Founder Meetup" },
    mode: { type: String, enum: ["Online", "In-Person", "Hybrid"], default: "Online" },
    startDate: { type: Date, required: true },
    endDate: { type: Date, default: null },
    timeLabel: { type: String, default: "6:00 PM - 8:00 PM IST" },
    venue: { type: String, default: "Online (Link shared after RSVP)" },
    city: { type: String, default: "Bengaluru" },
    meetingUrl: { type: String, default: "" },
    coverImage: { type: String, default: "" },
    capacity: { type: Number, default: 200 },
    priceInr: { type: Number, default: 0 },
    hostName: { type: String, default: "BusinessAlly Community" },
    speakers: [{ name: String, role: String, company: String }],
    rsvpCount: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: ["draft", "published", "cancelled"], default: "published" },
    audienceTargets: [{ type: String }],
    notifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

eventSchema.index({ status: 1, startDate: 1, mode: 1 });
eventSchema.index({ title: "text", summary: "text", description: "text", city: "text" });

export const Event = mongoose.model("Event", eventSchema);

const eventRsvpSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, default: "" },
    company: { type: String, default: "" },
    roleLabel: { type: String, default: "Attendee" },
    status: { type: String, enum: ["registered", "cancelled"], default: "registered" },
  },
  { timestamps: true }
);

eventRsvpSchema.index({ eventId: 1, email: 1 }, { unique: true });

export const EventRsvp = mongoose.model("EventRsvp", eventRsvpSchema);
