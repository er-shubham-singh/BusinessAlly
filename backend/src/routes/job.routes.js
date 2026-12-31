import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { CmsContent } from "../models/System.js";
import { JobApplication, APPLICATION_STATUSES } from "../models/JobApplication.js";
import { User } from "../models/User.js";
import { requireAuth, optionalAuth, requireAdmin } from "../middleware/auth.js";
import { asyncHandler, AppError } from "../middleware/errorHandler.js";
import { isCloudinaryConfigured, uploadRawToCloudinary } from "../utils/cloudinary.js";
import { sendTransactionalEmail } from "../utils/mailer.js";
import { createNotification, broadcastToAudience } from "../utils/notifications.js";

export const STATUS_LABELS = {
  new: "New Applied",
  screening: "Screening",
  shortlisted: "Shortlisted",
  next_round: "Next Round",
  interview: "Interview Scheduled",
  technical_round: "Technical Round",
  hr_round: "HR Round",
  offer: "Offer Extended",
  hired: "Hired",
  on_hold: "On Hold",
  rejected: "Rejected",
};

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok =
      /pdf|msword|wordprocessingml\.document/i.test(file.mimetype || "") ||
      /\.(pdf|doc|docx)$/i.test(file.originalname || "");
    if (!ok) return cb(new Error("Only PDF, DOC, or DOCX resume files up to 10 MB are allowed."));
    cb(null, true);
  },
});

function safeRegex(q) {
  const escaped = String(q || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i");
}

function parseSkills(raw) {
  if (Array.isArray(raw)) return raw.map((s) => String(s || "").trim()).filter(Boolean).slice(0, 25);
  return String(raw || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 25);
}

function buildJobResponse(item, appStats = null) {
  const meta = item.meta && typeof item.meta === "object" ? item.meta : {};
  const isClosed = meta.jobStatus === "closed" || item.isActive === false;
  return {
    _id: item._id,
    title: item.title,
    subtitle: item.subtitle || "",
    description: item.body || "",
    isPublished: item.isActive !== false,
    isFeatured: Boolean(meta.isFeatured),
    order: item.order || 0,
    company: meta.company || "PairWork",
    department: meta.department || "General",
    jobType: meta.jobType || "Full-Time",
    workMode: meta.workMode || "Remote",
    location: meta.location || "India / Remote",
    experience: meta.experience || "Any",
    degreeRequired: meta.degreeRequired || "Any Graduate",
    compensation: meta.compensation || "",
    openings: Number(meta.openings || 1),
    skills: Array.isArray(meta.skills) ? meta.skills : [],
    requirements: meta.requirements || "",
    responsibilities: meta.responsibilities || "",
    postedDate: meta.postedDate || (item.createdAt ? new Date(item.createdAt).toISOString().slice(0, 10) : ""),
    applicationDeadline: meta.applicationDeadline || "",
    jobStatus: meta.jobStatus || (isClosed ? "closed" : "open"),
    notifyCategories: Array.isArray(meta.notifyCategories) && meta.notifyCategories.length ? meta.notifyCategories : ["all"],
    notifyOnPublish: Boolean(meta.notifyOnPublish),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    applicantCount: appStats?.total || 0,
    pipeline: appStats || null,
  };
}

function getEmptyStatusCounts() {
  const counts = { all: 0 };
  for (const st of APPLICATION_STATUSES) counts[st] = 0;
  return counts;
}

function countByField(docs, field) {
  const counts = {};
  for (const doc of docs) {
    const val = String(doc[field] || "").trim();
    if (!val) continue;
    counts[val] = (counts[val] || 0) + 1;
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([value, count]) => ({ value, count }));
}

export const publicJobRouter = express.Router();
export const adminJobRouter = express.Router();

// ── Public endpoints (/api/v1/jobs) ───────────────────────────────────────────

publicJobRouter.post(
  "/upload-resume",
  resumeUpload.single("resume"),
  asyncHandler(async (req, res) => {
    if (!req.file?.buffer) {
      throw new AppError(400, "MISSING_FILE", "Please select a resume file (PDF, DOC, or DOCX).");
    }
    if (!isCloudinaryConfigured()) {
      throw new AppError(503, "UPLOAD_UNAVAILABLE", "Resume upload storage is not configured. Please paste a Drive/portfolio link instead.");
    }
    const result = await uploadRawToCloudinary({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || "application/pdf",
      fileName: req.file.originalname || "resume.pdf",
      folder: "pairwork/resumes",
    });
    res.status(201).json({
      success: true,
      message: "Resume uploaded successfully!",
      data: {
        url: result.secure_url,
        fileName: req.file.originalname || "resume.pdf",
        bytes: result.bytes,
      },
    });
  })
);

publicJobRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search, department, jobType, workMode, degree, location } = req.query || {};
    const query = { section: "career", isActive: true };
    if (department && department !== "all") query["meta.department"] = safeRegex(department);
    if (jobType && jobType !== "all") query["meta.jobType"] = safeRegex(jobType);
    if (workMode && workMode !== "all") query["meta.workMode"] = safeRegex(workMode);
    if (degree && degree !== "all") query["meta.degreeRequired"] = safeRegex(degree);
    if (location && location !== "all") query["meta.location"] = safeRegex(location);
    if (search && String(search).trim()) {
      const rx = safeRegex(search);
      query.$or = [
        { title: rx },
        { body: rx },
        { "meta.company": rx },
        { "meta.department": rx },
        { "meta.location": rx },
        { "meta.jobType": rx },
        { "meta.workMode": rx },
        { "meta.degreeRequired": rx },
        { "meta.skills": rx },
      ];
    }

    const [items, allPublished] = await Promise.all([
      CmsContent.find(query).sort({ order: 1, createdAt: -1 }).limit(150).lean(),
      CmsContent.find({ section: "career", isActive: true }).select("meta").lean(),
    ]);

    const jobs = items.filter((i) => i.meta?.jobStatus !== "closed").map((i) => buildJobResponse(i));

    const deptSet = new Set();
    const typeSet = new Set();
    const modeSet = new Set();
    const degSet = new Set();
    const locSet = new Set();
    for (const r of allPublished) {
      const m = r.meta || {};
      if (m.jobStatus === "closed") continue;
      if (m.department) deptSet.add(m.department);
      if (m.jobType) typeSet.add(m.jobType);
      if (m.workMode) modeSet.add(m.workMode);
      if (m.degreeRequired) degSet.add(m.degreeRequired);
      if (m.location) locSet.add(m.location);
    }

    res.json({
      success: true,
      data: {
        jobs,
        total: jobs.length,
        facets: {
          departments: Array.from(deptSet).sort(),
          jobTypes: Array.from(typeSet).sort(),
          workModes: Array.from(modeSet).sort(),
          degrees: Array.from(degSet).sort(),
          locations: Array.from(locSet).sort(),
        },
      },
    });
  })
);

publicJobRouter.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const email = String(req.user.email || "").trim().toLowerCase();
    const applications = await JobApplication.find({
      $or: [{ applicantUser: req.user._id }, ...(email ? [{ email }] : [])],
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ success: true, data: { applications } });
  })
);

publicJobRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(404, "NOT_FOUND", "Job not found.");
    }
    const item = await CmsContent.findOne({ _id: req.params.id, section: "career", isActive: true }).lean();
    if (!item) throw new AppError(404, "NOT_FOUND", "Job not found.");
    res.json({ success: true, data: { job: buildJobResponse(item) } });
  })
);

publicJobRouter.post(
  "/:id/apply",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const jobIdParam = req.params.id;
    let jobDoc = null;
    if (jobIdParam && jobIdParam !== "general" && mongoose.Types.ObjectId.isValid(jobIdParam)) {
      jobDoc = await CmsContent.findOne({ _id: jobIdParam, section: "career" }).lean();
      if (!jobDoc) throw new AppError(404, "NOT_FOUND", "Job posting not found.");
      if (jobDoc.meta?.jobStatus === "closed") {
        throw new AppError(400, "JOB_CLOSED", "This role is closed for new applications.");
      }
    }

    const {
      jobTitle,
      name,
      email,
      phone,
      experienceType,
      totalExperienceYears,
      totalExperienceMonths,
      workExperiences,
      educations,
      certifications,
      degree,
      college,
      designation,
      currentCompany,
      location,
      skills,
      experience,
      currentCtc,
      expectedCtc,
      noticePeriod,
      linkedin,
      portfolio,
      resumeUrl,
      resumeFileName,
      coverLetter,
    } = req.body || {};

    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new AppError(400, "INVALID_INPUT", "Valid full name and email address are required.");
    }

    if (jobDoc) {
      const existing = await JobApplication.findOne({ job: jobDoc._id, email: cleanEmail }).select("_id").lean();
      if (existing) {
        throw new AppError(409, "ALREADY_APPLIED", "You have already applied for this role with this email.");
      }
    }

    const cleanExpType = experienceType === "experienced" ? "experienced" : "fresher";
    const expYears = Math.min(Math.max(Number(totalExperienceYears || 0) || 0, 0), 60);
    const expMonths = Math.min(Math.max(Number(totalExperienceMonths || 0) || 0, 0), 11);

    const cleanWorkExps = (Array.isArray(workExperiences) ? workExperiences : [])
      .map((w) => ({
        companyName: String(w?.companyName || w?.company || "").trim(),
        designation: String(w?.designation || w?.role || "").trim(),
        startDate: String(w?.startDate || "").trim(),
        endDate: w?.currentlyWorking ? "" : String(w?.endDate || "").trim(),
        currentlyWorking: Boolean(w?.currentlyWorking),
        description: String(w?.description || "").trim().slice(0, 1000),
      }))
      .filter((w) => w.companyName || w.designation);

    const cleanEducations = (Array.isArray(educations) ? educations : [])
      .map((ed) => ({
        collegeName: String(ed?.collegeName || ed?.institution || "").trim(),
        degree: String(ed?.degree || "").trim(),
        duration: String(ed?.duration || "").trim(),
        status: ed?.status === "pursuing" ? "pursuing" : "completed",
      }))
      .filter((ed) => ed.collegeName || ed.degree);

    const cleanCerts = (Array.isArray(certifications) ? certifications : [])
      .map((ct) => ({
        name: String(ct?.name || "").trim(),
        issuer: String(ct?.issuer || "").trim(),
        year: String(ct?.year || ct?.date || "").trim(),
        url: String(ct?.url || ct?.credentialUrl || "").trim(),
      }))
      .filter((ct) => ct.name);

    const primaryEdu = cleanEducations[0] || {};
    const primaryWork = cleanWorkExps[0] || {};
    const summaryExp =
      String(experience || "").trim() ||
      (cleanExpType === "experienced"
        ? [expYears ? `${expYears} yr${expYears === 1 ? "" : "s"}` : "", expMonths ? `${expMonths} mo${expMonths === 1 ? "" : "s"}` : ""]
            .filter(Boolean)
            .join(" ") || "Experienced"
        : "Fresher");

    const resolvedTitle = String(jobDoc?.title || jobTitle || "General Application").trim();
    const company = jobDoc?.meta?.company || "PairWork";

    const application = await JobApplication.create({
      job: jobDoc?._id || null,
      applicantUser: req.user?._id || null,
      jobTitle: resolvedTitle,
      company,
      department: jobDoc?.meta?.department || "General",
      name: cleanName,
      email: cleanEmail,
      phone: String(phone || "").trim(),
      experienceType: cleanExpType,
      totalExperienceYears: cleanExpType === "experienced" ? expYears : 0,
      totalExperienceMonths: cleanExpType === "experienced" ? expMonths : 0,
      workExperiences: cleanExpType === "experienced" ? cleanWorkExps : [],
      educations: cleanEducations,
      certifications: cleanCerts,
      degree: String(degree || primaryEdu.degree || "").trim(),
      college: String(college || primaryEdu.collegeName || "").trim(),
      designation: String(designation || primaryWork.designation || (cleanExpType === "fresher" ? "Fresher" : "")).trim(),
      currentCompany: String(currentCompany || primaryWork.companyName || "").trim(),
      location: String(location || "").trim(),
      skills: parseSkills(skills),
      experience: summaryExp,
      currentCtc: String(currentCtc || "").trim(),
      expectedCtc: String(expectedCtc || "").trim(),
      noticePeriod: String(noticePeriod || "").trim(),
      linkedin: String(linkedin || "").trim(),
      portfolio: String(portfolio || resumeUrl || "").trim(),
      resumeUrl: String(resumeUrl || portfolio || "").trim(),
      resumeFileName: String(resumeFileName || "").trim(),
      coverLetter: String(coverLetter || "").trim().slice(0, 3000),
      appliedDate: new Date(),
      status: "new",
      currentRound: "Application Review",
      stageHistory: [
        {
          status: "new",
          round: "Application Review",
          note: "Application submitted via PairWork Jobs Portal.",
          updatedAt: new Date(),
        },
      ],
    });

    sendTransactionalEmail({
      to: cleanEmail,
      subject: `Application Received — ${resolvedTitle} | PairWork`,
      badge: "Application Confirmed",
      heading: `We received your application, ${cleanName}!`,
      intro: `Thank you for applying for "${resolvedTitle}" at ${company}. Our hiring team will review your profile and send status updates directly to ${cleanEmail}.`,
      details: [
        { label: "Role", value: resolvedTitle },
        { label: "Company", value: company },
        { label: "Experience", value: summaryExp },
        ...(application.resumeFileName ? [{ label: "Resume", value: application.resumeFileName }] : []),
      ],
      ctaText: "View Open Roles",
      ctaUrl: "/jobs",
      category: "jobs",
      respectUnsubscribe: false,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Application submitted! Confirmation email sent to ${cleanEmail}.`,
      data: { application },
    });
  })
);

// ── Admin endpoints (/api/v1/admin/jobs) ──────────────────────────────────────

adminJobRouter.use(requireAuth, requireAdmin);

adminJobRouter.get(
  "/dashboard",
  asyncHandler(async (_req, res) => {
    const [jobDocs, appDocs] = await Promise.all([
      CmsContent.find({ section: "career" }).sort({ createdAt: -1 }).lean(),
      JobApplication.find().sort({ createdAt: -1 }).limit(1000).lean(),
    ]);

    const statusCounts = getEmptyStatusCounts();
    statusCounts.all = appDocs.length;
    const jobAppCounts = {};

    for (const app of appDocs) {
      const st = APPLICATION_STATUSES.includes(app.status) ? app.status : "new";
      statusCounts[st] = (statusCounts[st] || 0) + 1;
      const key = app.job ? String(app.job) : app.jobTitle;
      jobAppCounts[key] = (jobAppCounts[key] || 0) + 1;
    }

    let openJobs = 0;
    let pausedJobs = 0;
    let closedJobs = 0;
    for (const j of jobDocs) {
      const st = j.meta?.jobStatus || (j.isActive === false ? "closed" : "open");
      if (st === "paused") pausedJobs += 1;
      else if (st === "closed" || j.isActive === false) closedJobs += 1;
      else openJobs += 1;
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const upcomingInterviews = appDocs
      .filter((a) => a.interviewDate && new Date(a.interviewDate) >= startOfToday && a.status !== "rejected")
      .sort((a, b) => new Date(a.interviewDate) - new Date(b.interviewDate))
      .slice(0, 12);

    const topJobs = jobDocs
      .map((j) => ({
        _id: j._id,
        title: j.title,
        department: j.meta?.department || "General",
        jobType: j.meta?.jobType || "Full-Time",
        jobStatus: j.meta?.jobStatus || (j.isActive === false ? "closed" : "open"),
        deadline: j.meta?.applicationDeadline || "",
        applicantCount: jobAppCounts[String(j._id)] || 0,
      }))
      .sort((a, b) => b.applicantCount - a.applicantCount)
      .slice(0, 8);

    res.json({
      success: true,
      data: {
        summary: {
          totalJobs: jobDocs.length,
          openJobs,
          pausedJobs,
          closedJobs,
          totalApplications: appDocs.length,
          upcomingInterviewsCount: upcomingInterviews.length,
        },
        statusCounts,
        upcomingInterviews,
        recentApplications: appDocs.slice(0, 8),
        topJobs,
      },
    });
  })
);

adminJobRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { search, status, department } = req.query || {};
    const [jobDocs, appAgg] = await Promise.all([
      CmsContent.find({ section: "career" }).sort({ createdAt: -1 }).limit(300).lean(),
      JobApplication.aggregate([
        { $group: { _id: { job: "$job", status: "$status" }, count: { $sum: 1 } } },
      ]),
    ]);

    const statsMap = {};
    for (const row of appAgg) {
      const key = row._id?.job ? String(row._id.job) : null;
      if (!key) continue;
      if (!statsMap[key]) statsMap[key] = { total: 0, new: 0, shortlisted: 0, interview: 0, hired: 0, rejected: 0 };
      statsMap[key].total += row.count;
      if (statsMap[key][row._id.status] !== undefined) statsMap[key][row._id.status] += row.count;
    }

    let jobs = jobDocs.map((j) => buildJobResponse(j, statsMap[String(j._id)] || { total: 0 }));
    if (status && status !== "all") jobs = jobs.filter((j) => j.jobStatus === status);
    if (department && department !== "all") jobs = jobs.filter((j) => safeRegex(department).test(j.department));
    if (search && String(search).trim()) {
      const rx = safeRegex(search);
      jobs = jobs.filter((j) =>
        rx.test(`${j.title} ${j.company} ${j.department} ${j.jobType} ${j.workMode} ${j.location} ${(j.skills || []).join(" ")}`)
      );
    }

    res.json({ success: true, data: { jobs, total: jobs.length } });
  })
);

adminJobRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const title = String(body.title || "").trim();
    if (!title) throw new AppError(400, "MISSING_TITLE", "Job title is required.");

    const allowedNotifyRoles = ["all", "business", "consultant", "partner", "client"];
    const notifyCategories = Array.isArray(body.notifyCategories)
      ? body.notifyCategories.filter((r) => allowedNotifyRoles.includes(r))
      : ["all"];
    const resolvedNotifyCategories = notifyCategories.length ? notifyCategories : ["all"];
    const shouldNotify = Boolean(body.notifyOnPublish || body.notifyUsers);

    const jobStatus = ["open", "paused", "closed"].includes(body.jobStatus) ? body.jobStatus : "open";
    const meta = {
      company: String(body.company || "PairWork").trim(),
      department: String(body.department || "General").trim(),
      jobType: String(body.jobType || "Full-Time").trim(),
      workMode: String(body.workMode || "Remote").trim(),
      location: String(body.location || "India / Remote").trim(),
      experience: String(body.experience || "0–2 years").trim(),
      degreeRequired: String(body.degreeRequired || "Any Graduate").trim(),
      compensation: String(body.compensation || "").trim(),
      openings: Math.max(Number(body.openings || 1), 1),
      skills: parseSkills(body.skills),
      requirements: String(body.requirements || "").trim(),
      responsibilities: String(body.responsibilities || "").trim(),
      postedDate: body.postedDate ? String(body.postedDate).slice(0, 10) : new Date().toISOString().slice(0, 10),
      applicationDeadline: body.applicationDeadline ? String(body.applicationDeadline).slice(0, 10) : "",
      jobStatus,
      isFeatured: Boolean(body.isFeatured),
      notifyOnPublish: shouldNotify,
      notifyCategories: resolvedNotifyCategories,
    };

    const doc = await CmsContent.create({
      section: "career",
      title,
      subtitle: String(body.subtitle || `${meta.jobType} · ${meta.workMode} · ${meta.location}`).trim(),
      body: String(body.description || "").trim(),
      meta,
      isActive: body.isPublished !== false && jobStatus !== "closed",
    });

    if (shouldNotify && doc.isActive) {
      broadcastToAudience({
        audienceTargets: resolvedNotifyCategories,
        channels: { push: true, email: false },
        title: `New Job Opening: ${doc.title}`,
        body: `${meta.company} is hiring (${meta.jobType}, ${meta.location}). Apply now on PairWork!`,
        linkUrl: `/jobs/${doc._id}`,
      }).catch(() => {});
    }

    res.status(201).json({ success: true, message: `Job "${doc.title}" posted!`, data: { job: buildJobResponse(doc) } });
  })
);

adminJobRouter.get(
  "/applications",
  asyncHandler(async (req, res) => {
    const { search, status, jobId, role, degree, designation, location, noticePeriod, interview } = req.query || {};
    const query = {};
    if (status && status !== "all" && APPLICATION_STATUSES.includes(status)) query.status = status;
    if (jobId && jobId !== "all" && mongoose.Types.ObjectId.isValid(jobId)) query.job = jobId;
    if (role && role !== "all") query.jobTitle = safeRegex(role);
    if (degree && degree !== "all") query.degree = safeRegex(degree);
    if (designation && designation !== "all") query.designation = safeRegex(designation);
    if (location && location !== "all") query.location = safeRegex(location);
    if (noticePeriod && noticePeriod !== "all") query.noticePeriod = safeRegex(noticePeriod);
    if (interview === "scheduled") query.interviewDate = { $ne: null };
    else if (interview === "upcoming") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      query.interviewDate = { $gte: startOfToday };
      if (!query.status) query.status = { $ne: "rejected" };
    }

    if (search && String(search).trim()) {
      const rx = safeRegex(search);
      query.$or = [
        { name: rx },
        { email: rx },
        { phone: rx },
        { jobTitle: rx },
        { company: rx },
        { department: rx },
        { degree: rx },
        { college: rx },
        { designation: rx },
        { currentCompany: rx },
        { location: rx },
        { experience: rx },
        { skills: rx },
        { "workExperiences.companyName": rx },
        { "workExperiences.designation": rx },
        { "educations.degree": rx },
        { "educations.collegeName": rx },
        { "certifications.name": rx },
        { "certifications.issuer": rx },
      ];
    }

    const [applications, allForFacets] = await Promise.all([
      JobApplication.find(query).sort({ createdAt: -1 }).limit(300).lean(),
      JobApplication.find().select("status jobTitle degree designation location noticePeriod").limit(1500).lean(),
    ]);

    const statusCounts = getEmptyStatusCounts();
    statusCounts.all = allForFacets.length;
    for (const a of allForFacets) {
      const st = APPLICATION_STATUSES.includes(a.status) ? a.status : "new";
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }

    res.json({
      success: true,
      data: {
        applications,
        total: applications.length,
        statusCounts,
        facets: {
          roles: countByField(allForFacets, "jobTitle"),
          degrees: countByField(allForFacets, "degree"),
          designations: countByField(allForFacets, "designation"),
          locations: countByField(allForFacets, "location"),
          noticePeriods: countByField(allForFacets, "noticePeriod"),
        },
      },
    });
  })
);

adminJobRouter.get(
  "/applications/:appId",
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.appId)) {
      throw new AppError(400, "INVALID_ID", "Invalid application ID.");
    }
    const application = await JobApplication.findById(req.params.appId).lean();
    if (!application) throw new AppError(404, "NOT_FOUND", "Application not found.");
    const jobItem = application.job ? await CmsContent.findById(application.job).lean() : null;
    res.json({ success: true, data: { application, job: jobItem ? buildJobResponse(jobItem) : null } });
  })
);

adminJobRouter.patch(
  "/applications/:appId",
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.appId)) {
      throw new AppError(400, "INVALID_ID", "Invalid application ID.");
    }
    const existing = await JobApplication.findById(req.params.appId);
    if (!existing) throw new AppError(404, "NOT_FOUND", "Application not found.");

    const body = req.body || {};
    const updates = {};
    if (body.status !== undefined) {
      if (!APPLICATION_STATUSES.includes(body.status)) {
        throw new AppError(400, "INVALID_STATUS", "Invalid application status.");
      }
      updates.status = body.status;
    }
    if (body.currentRound !== undefined) updates.currentRound = String(body.currentRound || "").trim();
    if (body.interviewDate !== undefined) updates.interviewDate = body.interviewDate ? new Date(body.interviewDate) : null;
    if (body.interviewTime !== undefined) updates.interviewTime = String(body.interviewTime || "").trim();
    if (body.interviewMode !== undefined && ["", "online", "phone", "in_person"].includes(body.interviewMode)) {
      updates.interviewMode = body.interviewMode;
    }
    if (body.interviewLink !== undefined) updates.interviewLink = String(body.interviewLink || "").trim();
    if (body.interviewerName !== undefined) updates.interviewerName = String(body.interviewerName || "").trim();
    if (body.rating !== undefined) updates.rating = Math.min(Math.max(Number(body.rating || 0), 0), 5);
    if (body.adminNotes !== undefined) updates.adminNotes = String(body.adminNotes || "").trim().slice(0, 3000);
    if (body.rejectionMessage !== undefined) updates.rejectionMessage = String(body.rejectionMessage || "").trim().slice(0, 2000);

    const noteText = String(body.stageNote || body.rejectionMessage || "").trim();
    const shouldLog =
      body.status !== undefined || body.currentRound !== undefined || body.interviewDate !== undefined || Boolean(noteText);

    const updateOp = { $set: updates };
    if (shouldLog) {
      updateOp.$push = {
        stageHistory: {
          status: updates.status || existing.status,
          round: updates.currentRound !== undefined ? updates.currentRound : existing.currentRound,
          note: noteText,
          interviewDate: updates.interviewDate !== undefined ? updates.interviewDate : existing.interviewDate,
          interviewTime: updates.interviewTime !== undefined ? updates.interviewTime : existing.interviewTime,
          updatedBy: req.user._id,
          updatedAt: new Date(),
        },
      };
    }

    const updated = await JobApplication.findByIdAndUpdate(req.params.appId, updateOp, { new: true }).lean();
    const statusLabel = STATUS_LABELS[updated.status] || updated.status;

    let emailSent = false;
    if (body.sendEmail !== false) {
      const details = [
        { label: "Role", value: updated.jobTitle },
        { label: "New Status", value: statusLabel },
        ...(updated.currentRound ? [{ label: "Round", value: updated.currentRound }] : []),
        ...(updated.interviewDate
          ? [
              {
                label: "Interview",
                value: `${new Date(updated.interviewDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}${updated.interviewTime ? ` at ${updated.interviewTime}` : ""}`,
              },
            ]
          : []),
        ...(updated.interviewMode ? [{ label: "Mode", value: updated.interviewMode.replace("_", " ").toUpperCase() }] : []),
        ...(updated.interviewerName ? [{ label: "Interviewer", value: updated.interviewerName }] : []),
      ];

      const mailRes = await sendTransactionalEmail({
        to: updated.email,
        subject: `Application Update: ${statusLabel} — ${updated.jobTitle}`,
        badge: statusLabel,
        heading: `Update on your ${updated.jobTitle} application`,
        intro: noteText || `Your application status has been updated to ${statusLabel}.`,
        details,
        ctaText: updated.interviewLink ? "Join Interview" : "View Jobs Portal",
        ctaUrl: updated.interviewLink || "/jobs",
        category: "jobs",
        respectUnsubscribe: false,
      }).catch(() => ({ sent: false }));
      emailSent = Boolean(mailRes?.sent);
    }

    const targetUserId =
      updated.applicantUser || (await User.findOne({ email: updated.email }).select("_id").lean())?._id || null;
    if (targetUserId && shouldLog) {
      createNotification({
        userId: targetUserId,
        title: `Job Update: ${statusLabel}`,
        body: `Your application for "${updated.jobTitle}" moved to ${statusLabel}.`,
        type: "system",
        linkUrl: "/jobs",
        meta: { applicationId: String(updated._id) },
      }).catch(() => {});
    }

    res.json({
      success: true,
      message: emailSent ? `Moved to ${statusLabel} & email sent to ${updated.email}!` : `Moved to ${statusLabel}.`,
      data: { application: updated, emailSent },
    });
  })
);

adminJobRouter.delete(
  "/applications/:appId",
  asyncHandler(async (req, res) => {
    const deleted = await JobApplication.findByIdAndDelete(req.params.appId);
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Application not found.");
    res.json({ success: true, message: "Application deleted." });
  })
);

adminJobRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError(400, "INVALID_ID", "Invalid job ID.");
    }
    const item = await CmsContent.findOne({ _id: req.params.id, section: "career" }).lean();
    if (!item) throw new AppError(404, "NOT_FOUND", "Job not found.");
    const applications = await JobApplication.find({ job: item._id }).sort({ createdAt: -1 }).lean();
    const statusCounts = getEmptyStatusCounts();
    statusCounts.all = applications.length;
    for (const a of applications) {
      const st = APPLICATION_STATUSES.includes(a.status) ? a.status : "new";
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }
    res.json({
      success: true,
      data: { job: buildJobResponse(item, { total: applications.length, ...statusCounts }), applications, statusCounts },
    });
  })
);

const updateJobHandler = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    throw new AppError(400, "INVALID_ID", "Invalid job ID.");
  }
  const existing = await CmsContent.findOne({ _id: req.params.id, section: "career" });
  if (!existing) throw new AppError(404, "NOT_FOUND", "Job not found.");
  const body = req.body || {};
  const meta = { ...(existing.meta || {}) };
  for (const k of ["company", "department", "jobType", "workMode", "location", "experience", "degreeRequired", "compensation", "requirements", "responsibilities"]) {
    if (body[k] !== undefined) meta[k] = String(body[k] || "").trim();
  }
  if (body.openings !== undefined) meta.openings = Math.max(Number(body.openings || 1), 1);
  if (body.skills !== undefined) meta.skills = parseSkills(body.skills);
  if (body.postedDate !== undefined) meta.postedDate = String(body.postedDate || "").slice(0, 10);
  if (body.applicationDeadline !== undefined) meta.applicationDeadline = String(body.applicationDeadline || "").slice(0, 10);
  if (body.jobStatus !== undefined && ["open", "paused", "closed"].includes(body.jobStatus)) meta.jobStatus = body.jobStatus;
  if (body.isFeatured !== undefined) meta.isFeatured = Boolean(body.isFeatured);
  if (body.notifyOnPublish !== undefined) meta.notifyOnPublish = Boolean(body.notifyOnPublish);
  if (Array.isArray(body.notifyCategories)) {
    const allowed = ["all", "business", "consultant", "partner", "client"];
    const cleaned = body.notifyCategories.filter((r) => allowed.includes(r));
    meta.notifyCategories = cleaned.length ? cleaned : ["all"];
  }

  if (body.title !== undefined && String(body.title).trim()) existing.title = String(body.title).trim();
  if (body.subtitle !== undefined) existing.subtitle = String(body.subtitle || "").trim();
  if (body.description !== undefined) existing.body = String(body.description || "").trim();
  existing.meta = meta;
  existing.markModified("meta");
  if (body.isPublished !== undefined) existing.isActive = Boolean(body.isPublished);
  else if (body.jobStatus !== undefined) existing.isActive = body.jobStatus !== "closed";
  await existing.save();

  res.json({ success: true, message: "Job updated.", data: { job: buildJobResponse(existing.toObject()) } });
});

adminJobRouter.put("/:id", updateJobHandler);
adminJobRouter.patch("/:id", updateJobHandler);

adminJobRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const deleted = await CmsContent.findOneAndDelete({ _id: req.params.id, section: "career" });
    if (!deleted) throw new AppError(404, "NOT_FOUND", "Job not found.");
    res.json({ success: true, message: "Job deleted." });
  })
);
