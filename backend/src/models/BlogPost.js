import mongoose from "mongoose";

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    excerpt: { type: String, default: "" },
    content: { type: String, default: "" }, // Markdown or safe HTML
    category: { type: String, required: true, default: "Fundraising" },
    tags: [{ type: String }],
    coverImage: { type: String, default: "", trim: true },
    authorName: { type: String, default: "BusinessAlly Editorial" },
    authorRole: { type: String, default: "Research & Insights Desk" },
    readTimeMinutes: { type: Number, default: 5 },
    seoTitle: { type: String, default: "" },
    seoDescription: { type: String, default: "" },
    status: { type: String, enum: ["draft", "scheduled", "published"], default: "draft" },
    publishAt: { type: Date, default: Date.now },
    audienceTargets: [{ type: String }],
    notifiedAt: { type: Date, default: null },
    viewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

blogPostSchema.index({ status: 1, publishAt: -1 });
blogPostSchema.index({ coverImage: 1 }, { sparse: true });
blogPostSchema.index({ title: "text", excerpt: "text", content: "text", category: "text" });

export const BlogPost = mongoose.model("BlogPost", blogPostSchema);
