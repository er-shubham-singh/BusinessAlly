import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { JobApplication } from "../models/JobApplication.js";
import { isCloudinaryConfigured } from "../utils/cloudinary.js";

function buildMinimalPdfBuffer(title, subtitle, bodyLines) {
  const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const lines = [
    "BT",
    "/F1 18 Tf",
    "50 760 Td",
    `(${esc(title)}) Tj`,
    "/F1 11 Tf",
    "0 -22 Td",
    `(${esc(subtitle)}) Tj`,
    "0 -28 Td",
  ];
  for (const line of bodyLines) {
    lines.push(`(${esc(line)}) Tj`);
    lines.push("0 -18 Td");
  }
  lines.push("ET");
  const stream = lines.join("\n");

  const objs = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(stream, "utf8")} >> stream\n${stream}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ];

  let out = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(out, "utf8"));
    out += obj + "\n";
  }
  const xrefPos = Buffer.byteLength(out, "utf8");
  out += `xref\n0 ${objs.length + 1}\n`;
  out += "0000000000 65535 f \n";
  for (let i = 1; i <= objs.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "utf8");
}

function toLinkedInSlug(name) {
  return String(name || "candidate")
    .toLowerCase()
    .replace(/^adv\.\s*/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") + "-pairwork-demo";
}

function toFileName(name, role) {
  const cleanName = String(name || "Candidate")
    .replace(/^adv\.\s*/i, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  const shortRole = String(role || "Resume")
    .split(/[\s(/-]+/)[0]
    .replace(/[^a-zA-Z0-9]/g, "");
  return `${cleanName}_${shortRole}_Resume.pdf`;
}

async function run() {
  const pdfPath = path.resolve(process.cwd(), "../frontend/public/sample-resume.pdf");
  fs.mkdirSync(path.dirname(pdfPath), { recursive: true });
  const pdfBuf = buildMinimalPdfBuffer(
    "PairWork — Sample Candidate Resume",
    "Demo PDF attached to seeded applicants for preview & download verification",
    [
      "Profile: Verified candidate seeded via PairWork Hiring Console.",
      "Skills: Next.js, React, Node.js, MongoDB, TypeScript, Figma, B2B Growth.",
      "Experience: Sample work history, education & certifications stored in MongoDB.",
      "Note: Real applicant uploads are stored directly in Cloudinary via POST /api/v1/jobs/upload-resume.",
    ]
  );
  fs.writeFileSync(pdfPath, pdfBuf);

  await connectDB();

  const apps = await JobApplication.find({}).lean();
  let updated = 0;

  for (const app of apps) {
    const patch = {};
    if (!app.resumeUrl) patch.resumeUrl = "/sample-resume.pdf";
    if (!app.portfolio) patch.portfolio = patch.resumeUrl || app.resumeUrl || "/sample-resume.pdf";
    if (!app.resumeFileName) patch.resumeFileName = toFileName(app.name, app.jobTitle);
    if (!app.linkedin) patch.linkedin = `https://www.linkedin.com/in/${toLinkedInSlug(app.name)}`;

    if (Object.keys(patch).length > 0) {
      await JobApplication.updateOne({ _id: app._id }, { $set: patch });
      updated += 1;
    }
  }

  const [total, withResume, withLinkedIn] = await Promise.all([
    JobApplication.countDocuments({}),
    JobApplication.countDocuments({ resumeUrl: { $ne: "" } }),
    JobApplication.countDocuments({ linkedin: { $ne: "" } }),
  ]);

  console.log(
    JSON.stringify(
      {
        pdfWritten: pdfPath,
        pdfBytes: pdfBuf.length,
        cloudinaryConfigured: isCloudinaryConfigured(),
        updated,
        total,
        withResume,
        withLinkedIn,
      },
      null,
      2
    )
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("PATCH_ERROR:", err);
  process.exit(1);
});
