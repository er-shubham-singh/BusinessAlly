import bcrypt from "bcryptjs";
import { connectDB } from "../config/db.js";
import { User } from "../models/User.js";
import { Business } from "../models/Business.js";
import { Investor } from "../models/Investor.js";
import { Bid } from "../models/Bid.js";
import { Founder } from "../models/Founder.js";
import { CoFounder } from "../models/CoFounder.js";
import { Consultant } from "../models/Consultant.js";
import { Course } from "../models/Course.js";
import { Event } from "../models/Event.js";
import { BlogPost } from "../models/BlogPost.js";
import { Coupon, CmsContent, Setting } from "../models/System.js";
import { Payment, Payout } from "../models/Payment.js";
import { slugify } from "../utils/helpers.js";
import { normalizeDomain } from "../utils/validateCompanyEmail.js";

const DRY_RUN = process.argv.includes("--dry-run");

function futureSlot(daysFromNow, startHour, endHour, allowedPlatform = "both") {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const dateStr = d.toISOString().slice(0, 10);
  const pad = (n) => String(n).padStart(2, "0");
  const startTime = `${pad(startHour)}:00`;
  const endTime = `${pad(endHour)}:00`;
  return {
    date: dateStr,
    startTime,
    endTime,
    startISO: new Date(`${dateStr}T${startTime}:00+05:30`),
    endISO: new Date(`${dateStr}T${endTime}:00+05:30`),
    allowedPlatform,
    isBooked: false,
  };
}

async function run() {
  console.log(`[SEED] Running BusinessAlly seed script (${DRY_RUN ? "DRY RUN" : "COMMIT"})...`);
  await connectDB();

  const passwordHash = await bcrypt.hash("Demo@2026!", 10);

  const demoUsers = [
    { name: "Arjun Mehta", email: "admin@businessally.in", role: "admin", companyName: "BusinessAlly", title: "Platform Administrator", city: "Bengaluru", isEmailVerified: true, credits: 9999, projectSlots: 10 },
    { name: "Kavya Nair", email: "founder@kavyafin.in", role: "business", companyName: "KavyaFin Technologies", title: "Founder & CEO", city: "Bengaluru", isEmailVerified: true, credits: 500, projectSlots: 2 },
    { name: "Rohan Deshmukh", email: "investor@meridianventures.in", role: "investor", companyName: "Meridian Growth Capital", title: "Managing Partner", city: "Mumbai", isEmailVerified: true, credits: 600, projectSlots: 0 },
    { name: "Dr. Meera Iyer", email: "meera@iyeradvisory.in", role: "consultant", companyName: "Iyer Growth Advisory", title: "Ex-McKinsey Strategy Advisor", city: "Mumbai", isEmailVerified: true, credits: 450, projectSlots: 0 },
    { name: "Siddharth Rao", email: "siddharth@example.com", role: "client", companyName: "Independent Builder", title: "Aspiring Entrepreneur", city: "Hyderabad", isEmailVerified: true, credits: 300, projectSlots: 0 },
  ];

  const userMap = {};
  for (const u of demoUsers) {
    if (DRY_RUN) {
      console.log(`  [DRY] User: ${u.email} (${u.role})`);
      continue;
    }
    const existing = await User.findOneAndUpdate(
      { email: u.email },
      { $setOnInsert: { ...u, passwordHash, profileCompletion: 100 } },
      { upsert: true, new: true }
    );
    userMap[u.role] = existing;
  }

  const businesses = [
    {
      name: "KavyaFin Treasury",
      tagline: "Automated GST, cashflow forecasting, and working-capital intelligence for Indian SMEs.",
      description: "KavyaFin unifies Tally, Zoho Books, and bank APIs to deliver real-time cashflow visibility, automated GST reconciliation, and instant invoice discounting for 2,400+ growing Indian businesses.",
      industry: "FinTech",
      offeringType: "Products & Services",
      products: [
        { name: "GST Auto-Reconcile Suite", priceInr: 4999, description: "Monthly SaaS automation syncing Tally & Zoho Books." },
        { name: "Cashflow Radar Dashboard", priceInr: 2999, description: "Real-time runway, receivables & payout alerts." },
      ],
      services: [
        { name: "SME Finance Onboarding", description: "Dedicated setup & chart-of-accounts migration." },
      ],
      lifecycleStage: "Growth",
      fundingRound: "Series A",
      city: "Bengaluru",
      foundedYear: 2023,
      teamSize: "35",
      workEmail: "founder@kavyafin.in",
      website: "https://kavyafin.in",
      founderName: "Kavya Nair",
      revenueInr: 42000000,
      valuationInr: 280000000,
      askingAmountInr: 50000000,
      equityOfferedPct: 16,
      coverImage: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["₹4.2 Cr ARR growing 18% MoM", "2,400+ active SME accounts", "118% net dollar retention"],
      isFeatured: true,
    },
    {
      name: "VayuGrid Mobility",
      tagline: "Fast-swap EV battery infrastructure built for tier-1 and tier-2 last-mile logistics fleets.",
      description: "VayuGrid deploys IoT-monitored battery swap kiosks across Bengaluru, Pune, and Hyderabad, reducing commercial EV downtime by 74% with subscription-based energy packs.",
      industry: "Mobility & EV",
      offeringType: "Products & Services",
      products: [
        { name: "Smart Swap Kiosk v3", priceInr: 185000, description: "IoT-enabled 8-bay battery swap station for commercial fleets." },
        { name: "Fleet Telematics Pack", priceInr: 1499, description: "Per-vehicle monthly battery health & route analytics." },
      ],
      services: [
        { name: "Depot Charging Setup", description: "Turnkey EV hub installation & maintenance SLA." },
      ],
      lifecycleStage: "Early Revenue",
      fundingRound: "Seed",
      city: "Pune",
      foundedYear: 2024,
      teamSize: "22",
      workEmail: "hello@vayugrid.in",
      website: "https://vayugrid.in",
      founderName: "Devansh Kulkarni",
      revenueInr: 14500000,
      valuationInr: 110000000,
      askingAmountInr: 20000000,
      equityOfferedPct: 18,
      coverImage: "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["48 active swap stations", "180K+ monthly swaps", "Signed MoU with 3 delivery unicorns"],
      isFeatured: true,
    },
    {
      name: "ArogyaPulse AI",
      tagline: "Clinical triage and multilingual patient-intake copilot for mid-sized Indian hospital chains.",
      description: "Built with leading cardiologists and AI researchers, ArogyaPulse cuts OPD documentation time by 60% while supporting 11 Indian languages with NABH-compliant audit trails.",
      industry: "HealthTech",
      offeringType: "Products & Services",
      products: [
        { name: "OPD Voice Copilot", priceInr: 3999, description: "Multilingual clinical notes across 11 Indian languages." },
      ],
      services: [
        { name: "HIS/EMR Integration", description: "Custom NABH-compliant hospital deployment & staff training." },
      ],
      lifecycleStage: "Early Revenue",
      fundingRound: "Seed",
      city: "Hyderabad",
      foundedYear: 2023,
      teamSize: "19",
      workEmail: "team@arogyapulse.ai",
      website: "https://arogyapulse.ai",
      founderName: "Dr. Ananya Reddy",
      revenueInr: 19000000,
      valuationInr: 150000000,
      askingAmountInr: 25000000,
      equityOfferedPct: 15,
      coverImage: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["14 hospital chains live", "1.1M patient records processed", "SOC 2 Type II ready"],
      isFeatured: true,
    },
    {
      name: "KhetSetu AgriCloud",
      tagline: "Cold-chain orchestration and direct B2B farm-gate procurement platform.",
      description: "Connecting 8,500 FPO farmers directly with HORECA buyers and quick-commerce dark stores, cutting post-harvest spoilage from 24% to under 6%.",
      industry: "AgriTech",
      offeringType: "Services",
      services: [
        { name: "Cold-Chain Fulfillment", description: "Temperature-controlled farm-to-city dispatch for F&B brands." },
        { name: "Direct Farm Procurement", description: "Daily grade-checked produce sourcing across 8,500+ FPOs." },
      ],
      lifecycleStage: "Growth",
      fundingRound: "Series A",
      city: "Indore",
      foundedYear: 2022,
      teamSize: "48",
      workEmail: "founders@khetsetu.in",
      website: "https://khetsetu.in",
      founderName: "Harshvardhan Joshi",
      revenueInr: 84000000,
      valuationInr: 360000000,
      askingAmountInr: 65000000,
      equityOfferedPct: 17,
      coverImage: "https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["₹8.4 Cr annualized GMV margin", "680+ B2B buyers", "Profitable in MP cluster"],
      isFeatured: true,
    },
    {
      name: "CraftLoft D2C",
      tagline: "Ergonomic home-office furniture engineered in India for global hybrid teams.",
      description: "Omnichannel D2C furniture brand operating 6 experience studios with strong repeat enterprise corporate-gifting demand across Mumbai, Delhi NCR, and Bengaluru.",
      industry: "E-Commerce & D2C",
      offeringType: "Products",
      products: [
        { name: "ErgoPro Mesh Chair", priceInr: 14999, description: "Lumbar-supported executive seating with 5-year warranty." },
        { name: "Dual-Motor Standing Desk", priceInr: 28500, description: "Silent electric frame with solid oak tabletop." },
      ],
      services: [
        { name: "Corporate Office Fit-Outs", description: "Bulk ergonomic setups for hybrid teams." },
      ],
      lifecycleStage: "Profitable",
      fundingRound: "Bootstrapped",
      city: "Gurugram",
      foundedYear: 2022,
      teamSize: "30",
      workEmail: "care@craftloft.co",
      website: "https://craftloft.co",
      founderName: "Neha Malhotra",
      revenueInr: 120000000,
      valuationInr: 450000000,
      askingAmountInr: 40000000,
      equityOfferedPct: 10,
      coverImage: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["₹12 Cr FY revenue", "14% EBITDA margin", "4.8/5 across 3,200 reviews"],
      isFeatured: true,
    },
    {
      name: "NexaShield Cyber",
      tagline: "Zero-trust API security and automated DPDP Act compliance for SaaS teams.",
      description: "Helps fast-growing startups continuously scan APIs, cloud posture, and vendor consent flows to stay audit-ready for enterprise RFPs and India's DPDP framework.",
      industry: "Cybersecurity",
      offeringType: "Products & Services",
      products: [
        { name: "API Shield Scanner", priceInr: 7999, description: "Continuous automated endpoint & token security scanning." },
      ],
      services: [
        { name: "DPDP Compliance Audit", description: "End-to-end readiness review and consent architecture." },
      ],
      lifecycleStage: "MVP",
      fundingRound: "Pre-Seed",
      city: "Chennai",
      foundedYear: 2025,
      teamSize: "9",
      workEmail: "security@nexashield.io",
      website: "https://nexashield.io",
      founderName: "Karthik Subramanian",
      revenueInr: 4800000,
      valuationInr: 60000000,
      askingAmountInr: 12000000,
      equityOfferedPct: 18,
      coverImage: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["18 paying SaaS design partners", "Backed by cybersecurity angels", "SOC2 automation module live"],
      isFeatured: true,
    },
    {
      name: "PrakritiPack Bio",
      tagline: "Seaweed-based compostable packaging replacing single-use plastics in food delivery.",
      description: "Patented biodegradable film engineered to withstand hot curries and oils while decomposing in 90 days.",
      industry: "CleanTech & Climate",
      lifecycleStage: "Pre-Revenue",
      fundingRound: "Grant / Non-Dilutive",
      city: "Ahmedabad",
      foundedYear: 2025,
      teamSize: "8",
      workEmail: "info@prakritipack.in",
      website: "https://prakritipack.in",
      founderName: "Ritu Patel",
      revenueInr: 1200000,
      valuationInr: 35000000,
      askingAmountInr: 8000000,
      equityOfferedPct: 14,
      coverImage: "https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80",
      tractionHighlights: ["IIT-incubated IP patent filed", "Pilot underway with 4 QSR brands"],
      isFeatured: false,
      status: "pending", // shows in Admin Approval Queue immediately!
    },
  ];

  for (const b of businesses) {
    if (DRY_RUN) {
      console.log(`  [DRY] Business: ${b.name}`);
      continue;
    }
    const slug = slugify(b.name);
    await Business.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          ...b,
          slug,
          ownerId: userMap.business._id,
          status: b.status || "approved",
          approvedAt: b.status === "pending" ? null : new Date(),
        },
      },
      { upsert: true }
    );
  }

  const founders = [
    { name: "Kavya Nair", roleTitle: "Founder & CEO", company: "KavyaFin Treasury", industry: "FinTech", cohort: "BusinessAlly Innovation Alumni", originType: "internal", email: "founder@kavyafin.in", city: "Bengaluru", stage: "Series A", bio: "Building automated treasury infrastructure for Indian SMEs.", isFeatured: true, linkUser: "business" },
    { name: "Aarav Sharma", roleTitle: "Co-Founder & CEO", company: "StackFlow AI (YC W24)", industry: "AI & Machine Learning", cohort: "YC Alumni", badge: "YC Alumni", originType: "external", email: "aarav@stackflow.ai", city: "Bengaluru", stage: "Seed", bio: "YC W24 alumnus automating developer workflows for fintech engineering teams.", isFeatured: true },
    { name: "Ishita Gupta", roleTitle: "Founder", company: "MediLoop (YC S23)", industry: "HealthTech", cohort: "YC Alumni", badge: "YC Alumni", originType: "external", email: "ishita@mediloop.co", city: "Mumbai", stage: "Series A", bio: "YC S23 founder streamlining diagnostic labs across 9 Indian states.", isFeatured: true },
    { name: "Kabir Sengupta", roleTitle: "Founder & CEO", company: "VoltNest", industry: "Mobility & EV", cohort: "WTFund", badge: "WTFund", originType: "external", email: "kabir@voltnest.in", city: "Pune", stage: "Pre-Seed", bio: "Young founder building smart home EV charging controllers backed by WTFund.", isFeatured: true },
    { name: "Sanya Kapoor", roleTitle: "Founder", company: "KalaVerse", industry: "E-Commerce & D2C", cohort: "WTFund", badge: "WTFund", originType: "external", email: "sanya@kalaverse.in", city: "Jaipur", stage: "Pre-Seed", bio: "Connecting artisan clusters to global interiors marketplaces.", isFeatured: false },
    { name: "Devansh Kulkarni", roleTitle: "Founder & CEO", company: "VayuGrid Mobility", industry: "Mobility & EV", cohort: "BusinessAlly Innovation Alumni", originType: "internal", email: "hello@vayugrid.in", city: "Pune", stage: "Seed", bio: "Scaling battery swap stations for commercial electric fleets.", isFeatured: false },
    { name: "Vikram Rao", roleTitle: "Founder", company: "ShipOrbit", industry: "Logistics & Supply Chain", cohort: "Other", originType: "external", email: "vikram@shiporbit.in", city: "Chennai", stage: "Seed", bio: "Cross-border freight visibility platform serving 400+ exporters.", isFeatured: false },
    { name: "Neha Malhotra", roleTitle: "Founder & MD", company: "CraftLoft D2C", industry: "E-Commerce & D2C", cohort: "Other", originType: "external", email: "care@craftloft.co", city: "Gurugram", stage: "Profitable", bio: "Scaled D2C ergonomic furniture brand to ₹12 Cr profitable revenue.", isFeatured: false },
  ];

  for (const f of founders) {
    if (DRY_RUN) {
      console.log(`  [DRY] Founder: ${f.name} (${f.cohort})`);
      continue;
    }
    const { linkUser, ...rest } = f;
    await Founder.findOneAndUpdate(
      { name: f.name, company: f.company },
      { $setOnInsert: { ...rest, userId: linkUser ? userMap[linkUser]._id : null } },
      { upsert: true }
    );
  }

  // Strictly NO Founder roles and NO YC Alumni in /co-founders
  const cofounders = [
    { name: "Pranav Joshi", roleTitle: "CTO / IT Head", category: "Tech & Product", availability: "Full-Time", industry: "SaaS & Enterprise", skills: ["Next.js", "Node.js", "AWS", "AI Agents", "System Design"], experienceYears: 9, equityExpectation: "15% - 30%", city: "Bengaluru", email: "pranav.j@techleader.in", bio: "Built multi-tenant SaaS systems from 0 to 100K users; seeking a business-side leader for B2B AI.", lookingFor: "Domain-expert partner for B2B SaaS", isRegisteredProfile: true, badge: "Verified Member" },
    { name: "Ritika Jain", roleTitle: "CFO & Finance Lead", category: "Finance & Ops", availability: "Part-Time", industry: "FinTech", skills: ["Financial Modeling", "Fundraising", "FP&A", "GST & Compliance"], experienceYears: 11, equityExpectation: "5% - 12%", city: "Mumbai", email: "ritika@finops.in", bio: "Chartered Accountant and ex-VP Finance who helped 3 startups close Series A/B rounds.", lookingFor: "Early-revenue startup preparing for Series A", isRegisteredProfile: true, badge: "Verified Member" },
    { name: "Manish Tiwari", roleTitle: "CXO Executive", category: "Growth & Sales", availability: "Full-Time", industry: "E-Commerce & D2C", skills: ["Enterprise Sales", "GTM", "Partnerships", "P&L Ownership"], experienceYears: 12, equityExpectation: "10% - 20%", city: "Gurugram", email: "manish@growthcxo.in", bio: "Former Chief Business Officer scaling pan-India retail & enterprise revenue.", lookingFor: "High-margin D2C or B2B marketplace", isRegisteredProfile: false },
    { name: "Swati Kulkarni", roleTitle: "Design Director", category: "Design & Brand", availability: "Advisory", industry: "HealthTech", skills: ["Product UX", "Design Systems", "Brand Strategy", "Figma"], experienceYears: 8, equityExpectation: "4% - 10%", city: "Pune", email: "swati@uxstudio.in", bio: "Led product design for India's top telehealth app; passionate about accessible interfaces.", lookingFor: "Consumer or HealthTech MVP", isRegisteredProfile: false },
    { name: "Aditya Bose", roleTitle: "Agency Owner", category: "Agency & Leadership", availability: "Open to Explore", industry: "Media & Creator Economy", skills: ["Performance Marketing", "SEO", "Content Strategy", "Meta/Google Ads"], experienceYears: 10, equityExpectation: "8% - 15%", city: "Kolkata", email: "aditya@scaleagency.in", bio: "Runs a 25-person growth agency; looking to transition into a product-equity partnership.", lookingFor: "D2C or EdTech product with strong retention", isRegisteredProfile: false },
    { name: "Harish Nair", roleTitle: "VP Engineering", category: "Tech & Product", availability: "Full-Time", industry: "Cybersecurity", skills: ["Go", "Kubernetes", "Zero-Trust", "DevSecOps"], experienceYears: 13, equityExpectation: "15% - 25%", city: "Chennai", email: "harish@secarch.in", bio: "Architected enterprise security products serving global BFSI clients.", lookingFor: "DeepTech or Cybersecurity venture", isRegisteredProfile: false },
  ];

  for (const cf of cofounders) {
    if (DRY_RUN) {
      console.log(`  [DRY] Co-Founder Talent: ${cf.name} (${cf.roleTitle})`);
      continue;
    }
    await CoFounder.findOneAndUpdate(
      { name: cf.name, roleTitle: cf.roleTitle },
      { $setOnInsert: cf },
      { upsert: true }
    );
  }

  // Mix of scheduled consultants (with open timeSlots) AND unscheduled seeded consultants (timeSlots: [], availability: "Limited")
  const consultants = [
    {
      name: "Dr. Meera Iyer",
      headline: "Ex-McKinsey Strategy & Series A Fundraising Advisor",
      expertiseField: "Fundraising & Pitch Decks",
      skills: ["Investor Narrative", "Valuation", "Term Sheet Review", "GTM Strategy"],
      experienceYears: 14,
      education: "MBA, IIM Ahmedabad · PhD Strategy",
      certifications: [{ title: "CFA Charterholder", issuer: "CFA Institute", year: "2018", credentialUrl: "https://www.cfainstitute.org" }],
      bio: "Advised 60+ Indian startups raising over ₹450 Cr across Seed, Series A, and strategic exits.",
      hourlyFeeInr: 4500,
      minHours: 1,
      responseTime: "Within 4 hrs",
      consultationModes: ["Google Meet", "Zoom"],
      availability: "Available",
      timeSlots: [
        futureSlot(1, 11, 12, "both"),
        futureSlot(1, 16, 17, "google_meet"),
        futureSlot(2, 15, 16, "zoom"),
        futureSlot(3, 10, 11, "both"),
      ],
      email: "meera@iyeradvisory.in",
      phone: "+91 98201 44556",
      whatsapp: "+91 98201 44556",
      linkedinUrl: "https://linkedin.com/in/meeraiyer-demo",
      city: "Mumbai",
      languages: ["English", "Hindi", "Tamil"],
      rating: 4.9,
      reviewsCount: 47,
      sessionsCompleted: 112,
      isFeatured: true,
      linkUser: "consultant",
    },
    {
      name: "Saurabh Deshpande",
      headline: "Fractional CFO, SaaS Unit Economics & ESOP Structuring",
      expertiseField: "Financial Modeling & CFO",
      skills: ["3-Statement Models", "Due Diligence", "ESOP Pools", "Burn Optimization"],
      experienceYears: 11,
      education: "Chartered Accountant (ICAI)",
      certifications: [{ title: "SEBI Registered Research Analyst", issuer: "NISM", year: "2021", credentialUrl: "https://www.nism.ac.in" }],
      bio: "Helping founders build investor-grade financial models and pass Big-4 diligence effortlessly.",
      hourlyFeeInr: 3500,
      minHours: 1,
      responseTime: "Within 12 hrs",
      consultationModes: ["Google Meet"],
      availability: "Available",
      timeSlots: [
        futureSlot(1, 14, 15, "google_meet"),
        futureSlot(2, 18, 19, "google_meet"),
      ],
      email: "saurabh@cfodesk.in",
      phone: "+91 98112 77889",
      whatsapp: "+91 98112 77889",
      linkedinUrl: "https://linkedin.com/in/saurabh-cfo-demo",
      city: "Bengaluru",
      languages: ["English", "Hindi", "Marathi"],
      rating: 4.8,
      reviewsCount: 29,
      sessionsCompleted: 64,
      isFeatured: true,
    },
    {
      name: "Adv. Nisha Chawla",
      headline: "Startup Legal Counsel — SHA, Incorporation & IP Protection",
      expertiseField: "Legal, Compliance & ESOP",
      skills: ["SHA & SSA", "Founder Agreements", "DPDP Compliance", "Trademarks"],
      experienceYears: 9,
      education: "LL.B., National Law School Bengaluru",
      certifications: [],
      bio: "Practical corporate counsel specializing in venture financing documents and regulatory readiness.",
      hourlyFeeInr: 3000,
      minHours: 1,
      responseTime: "Within 24 hrs",
      consultationModes: ["Google Meet", "Zoom"],
      availability: "Limited",
      timeSlots: [], // Unscheduled guard demo: blocks booking with 400 NO_TIME_SLOTS
      email: "nisha@chawlalegal.in",
      phone: "+91 98765 11223",
      whatsapp: "+91 98765 11223",
      linkedinUrl: "https://linkedin.com/in/nishachawla-demo",
      city: "New Delhi",
      languages: ["English", "Hindi"],
      rating: 4.7,
      reviewsCount: 18,
      sessionsCompleted: 41,
      isFeatured: false,
    },
    {
      name: "Raghavendra Menon",
      headline: "B2B GTM Architect & Enterprise Pipeline Mentor",
      expertiseField: "Go-To-Market & Growth",
      skills: ["Outbound Playbooks", "Pricing Strategy", "Enterprise Sales", "PLG"],
      experienceYears: 7,
      education: "B.Tech, IIT Madras",
      certifications: [],
      bio: "Scaled two SaaS startups from ₹0 to ₹20 Cr ARR with repeatable outbound and partner channels.",
      hourlyFeeInr: 2200,
      minHours: 1,
      responseTime: "Within 24 hrs",
      consultationModes: ["Zoom"],
      availability: "Limited",
      timeSlots: [], // Unscheduled guard demo
      email: "raghav@gtmcraft.in",
      phone: "+91 99001 33445",
      whatsapp: "+91 99001 33445",
      linkedinUrl: "https://linkedin.com/in/raghavmenon-demo",
      city: "Bengaluru",
      languages: ["English", "Malayalam", "Hindi"],
      rating: 4.9,
      reviewsCount: 14,
      sessionsCompleted: 27,
      isFeatured: false,
    },
  ];

  for (const con of consultants) {
    if (DRY_RUN) {
      console.log(`  [DRY] Consultant: ${con.name} (slots: ${con.timeSlots.length})`);
      continue;
    }
    const slug = slugify(con.name);
    const { linkUser, ...rest } = con;
    await Consultant.findOneAndUpdate(
      { slug },
      { $setOnInsert: { ...rest, slug, userId: linkUser ? userMap[linkUser]._id : null } },
      { upsert: true }
    );
  }

  const courses = [
    {
      title: "Business Growth Mastery: Zero to ₹10 Cr Revenue in India",
      subtitle: "Build repeatable sales engines, price products & services confidently, optimize operations, and scale across cities.",
      description: "A practical, operator-taught executive course covering every phase of building a durable, profitable Indian business.",
      category: "Business Strategy",
      level: "Intermediate",
      instructorName: "Dr. Meera Iyer",
      instructorTitle: "Ex-McKinsey · Strategy Advisor",
      priceInr: 2499,
      originalPriceInr: 6999,
      thumbnailUrl: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1000&q=80",
      totalDurationHours: 8,
      enrolledCount: 412,
      rating: 4.9,
      isFeatured: true,
      whatYouWillLearn: [
        "Position your products & services to win high-margin customers",
        "Build realistic revenue, CAC, LTV, and working-capital models",
        "Design SOPs, hiring scorecards & delegation frameworks",
        "Run disciplined 90-day quarterly execution sprints",
      ],
      sections: [
        {
          title: "Foundations of Scalable Growth",
          lectures: [
            { title: "Product-Market Fit Signals for Indian SMEs", durationMinutes: 14, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4", summary: "Validate repeat demand before scaling headcount.", isFreePreview: true },
            { title: "Pricing Products & B2B Services for Margin", durationMinutes: 19, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4", summary: "Tiered packaging strategies that increase average order value.", isFreePreview: false },
          ],
        },
        {
          title: "Operations & Repeatable Sales",
          lectures: [
            { title: "Building a 12-Step Sales & Onboarding Funnel", durationMinutes: 24, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4", summary: "Convert discovery calls into long-term retainers.", isFreePreview: false },
            { title: "Managing Cashflow, GST & Vendor Cycles", durationMinutes: 22, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4", summary: "Eliminate working-capital crunches during growth spurts.", isFreePreview: false },
          ],
        },
      ],
      announcements: [
        { title: "New DPDP Checklist Added", body: "Download the updated compliance checklist inside Module 2.", authorName: "Dr. Meera Iyer" },
      ],
    },
    {
      title: "Financial Modeling & Unit Economics for Founders",
      subtitle: "Master 3-statement startup models, runway scenarios, GST cashflow planning, and board reporting packs.",
      description: "Hands-on spreadsheet fluency tailored specifically to SaaS, D2C, and marketplace founders.",
      category: "Financial Mastery",
      level: "Beginner",
      instructorName: "Saurabh Deshpande",
      instructorTitle: "Fractional CFO · CA",
      priceInr: 1999,
      originalPriceInr: 4999,
      thumbnailUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1000&q=80",
      totalDurationHours: 6,
      enrolledCount: 318,
      rating: 4.8,
      isFeatured: true,
      whatYouWillLearn: [
        "Construct dynamic 36-month P&L, balance sheet, and cashflow statements",
        "Calculate cohort retention, gross margins & payback periods",
        "Run best/base/worst runway stress tests",
      ],
      sections: [
        {
          title: "Unit Economics Demystified",
          lectures: [
            { title: "Contribution Margin vs. Gross Margin", durationMinutes: 16, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4", summary: "Core profitability math for D2C and SaaS.", isFreePreview: true },
            { title: "CAC Payback & Burn Multiple", durationMinutes: 18, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4", summary: "Metrics boards actually inspect.", isFreePreview: false },
          ],
        },
      ],
    },
    {
      title: "B2B Go-To-Market & Enterprise Sales Engine",
      subtitle: "Design repeatable outbound pipelines, price for value, and close ₹10L+ ACV enterprise contracts.",
      description: "From first founder-led sales calls to hiring your first account executive team.",
      category: "Growth & Marketing",
      level: "All Levels",
      instructorName: "Raghavendra Menon",
      instructorTitle: "GTM Architect · IIT Madras",
      priceInr: 1799,
      originalPriceInr: 4499,
      thumbnailUrl: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1000&q=80",
      totalDurationHours: 5,
      enrolledCount: 276,
      rating: 4.8,
      isFeatured: true,
      whatYouWillLearn: [
        "Define laser-sharp ICPs and buying committees",
        "Craft cold emails that earn C-suite replies",
        "Run discovery calls that shorten sales cycles by 40%",
      ],
      sections: [
        {
          title: "ICP & Outbound Foundations",
          lectures: [
            { title: "Finding Your Wedge Customer", durationMinutes: 15, videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4", summary: "Nail your first 10 logo wins.", isFreePreview: true },
          ],
        },
      ],
    },
  ];

  for (const c of courses) {
    if (DRY_RUN) {
      console.log(`  [DRY] Course: ${c.title}`);
      continue;
    }
    const slug = slugify(c.title);
    await Course.findOneAndUpdate({ slug }, { $setOnInsert: { ...c, slug } }, { upsert: true });
  }

  const events = [
    {
      title: "Bengaluru Business Owners & Founders Mixer",
      summary: "Curated evening mixer connecting product makers, service agencies, and executive advisors over dinner and demos.",
      description: "Meet fellow business owners, showcase your products & services live, and build lasting partnerships across Bengaluru.",
      eventType: "Networking Mixer",
      mode: "In-Person",
      startDate: new Date(Date.now() + 5 * 86400000),
      timeLabel: "6:00 PM – 9:00 PM IST",
      venue: "91Springboard Koramangala, Bengaluru",
      city: "Bengaluru",
      coverImage: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80",
      capacity: 120,
      rsvpCount: 84,
      isFeatured: true,
      speakers: [
        { name: "Kavya Nair", role: "Founder & CEO", company: "KavyaFin Treasury" },
        { name: "Dr. Meera Iyer", role: "Principal Advisor", company: "Iyer Growth Advisory" },
      ],
    },
    {
      title: "DPDP Act & ESOP Structuring Masterclass",
      summary: "Live online clinic for business owners preparing compliance checklists, contracts, and employee equity pools.",
      description: "Interactive Q&A with corporate legal counsel covering 2026 compliance milestones.",
      eventType: "Webinar",
      mode: "Online",
      startDate: new Date(Date.now() + 10 * 86400000),
      timeLabel: "5:00 PM – 6:30 PM IST",
      venue: "Zoom (link emailed upon RSVP)",
      city: "Online",
      coverImage: "https://images.unsplash.com/photo-1591115765373-5207764f72e7?auto=format&fit=crop&w=1000&q=80",
      capacity: 500,
      rsvpCount: 214,
      isFeatured: true,
      speakers: [{ name: "Adv. Nisha Chawla", role: "Corporate Counsel", company: "Chawla Legal" }],
    },
    {
      title: "Mumbai Business Growth & CFO Roundtable",
      summary: "Closed-door hybrid roundtable on unit economics, cashflow health, and scaling B2B services profitably.",
      description: "Connect with fractional CFOs, operators, and growing business owners navigating profitable expansion.",
      eventType: "Business Roundtable",
      mode: "Hybrid",
      startDate: new Date(Date.now() + 17 * 86400000),
      timeLabel: "4:00 PM – 7:00 PM IST",
      venue: "BKC Executive Lounge, Mumbai + Live Stream",
      city: "Mumbai",
      coverImage: "https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1000&q=80",
      capacity: 80,
      rsvpCount: 53,
      isFeatured: true,
      speakers: [{ name: "Saurabh Deshpande", role: "Fractional CFO", company: "CFO Desk India" }],
    },
  ];

  for (const e of events) {
    if (DRY_RUN) {
      console.log(`  [DRY] Event: ${e.title}`);
      continue;
    }
    const slug = slugify(e.title);
    await Event.findOneAndUpdate({ slug }, { $setOnInsert: { ...e, slug } }, { upsert: true });
  }

  const blogs = [
    {
      title: "How Indian Business Owners Are Turning Service Expertise Into Scalable Products",
      excerpt: "Inside the packaging, pricing, and recurring-revenue playbooks helping agencies and consultancies scale cleanly in 2026.",
      content: `## Productizing High-Trust B2B Services\n\nLeading Indian business owners are pairing **fixed-scope productized offerings with recurring advisory retainers** to build predictable cashflow.\n\n### 1. Showcase Clear Outcomes\nList concrete deliverables, timelines, and transparent ₹ INR pricing so buyers immediately understand value.\n\n### 2. Turn Your Best Playbooks Into Repeatable Templates\nStandardize onboarding, audits, and reporting packs so your team delivers consistent quality at scale.\n\n### 3. Build Peer Partnerships\nNetwork with complementary business owners on BusinessAlly to cross-refer qualified clients.`,
      category: "Business Strategy",
      tags: ["Products", "Services", "India"],
      coverImage: "https://images.unsplash.com/photo-1553877522-43269d4ea984?auto=format&fit=crop&w=1000&q=80",
      authorName: "BusinessAlly Editorial",
      readTimeMinutes: 6,
      status: "published",
      publishAt: new Date(Date.now() - 2 * 86400000),
    },
    {
      title: "Working-Capital & Cashflow Benchmarks Every Growing Business Should Track",
      excerpt: "A practical framework comparing gross margins, receivables cycles, and GST planning in ₹ INR terms.",
      content: `## Cashflow Discipline Drives Resilience\n\nStrong top-line growth can still stall if receivables stretch past 60 days. Track **DSO, gross margin, and monthly fixed-cost runway** every week.\n\n### Key Rule of Thumb\nReview your 13-week rolling cashflow forecast every Monday morning alongside your finance advisor.`,
      category: "Market Insights",
      tags: ["Finance", "Cashflow", "CFO"],
      coverImage: "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1000&q=80",
      authorName: "Saurabh Deshpande",
      readTimeMinutes: 5,
      status: "published",
      publishAt: new Date(Date.now() - 5 * 86400000),
    },
    {
      title: "Building a World-Class Advisory Board Before Your First ₹10 Cr Year",
      excerpt: "How specialist consultants and fractional leaders compress years of trial-and-error into focused 60-minute sprints.",
      content: `## Leverage Experienced Operators\n\nGrowing business owners often hesitate to engage fractional advisors. Yet a single 60-minute architecture, compliance, or pricing review frequently saves months of costly rewrites.`,
      category: "Founder Playbooks",
      tags: ["Consultancy", "Growth", "Leadership"],
      coverImage: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1000&q=80",
      authorName: "Dr. Meera Iyer",
      readTimeMinutes: 4,
      status: "published",
      publishAt: new Date(Date.now() - 8 * 86400000),
    },
  ];

  for (const bl of blogs) {
    if (DRY_RUN) {
      console.log(`  [DRY] Blog: ${bl.title}`);
      continue;
    }
    const slug = slugify(bl.title);
    await BlogPost.findOneAndUpdate({ slug }, { $setOnInsert: { ...bl, slug } }, { upsert: true });
  }

  if (!DRY_RUN) {
    await Coupon.findOneAndUpdate(
      { code: "FREE100" },
      { $setOnInsert: { code: "FREE100", discountType: "percent", value: 100, appliesTo: "all", maxUses: 10000, isActive: true, description: "100% Free Business Listing Unlock Coupon (goes straight to Admin Approval)" } },
      { upsert: true }
    );
    await Coupon.findOneAndUpdate(
      { code: "ALLY100" },
      { $setOnInsert: { code: "ALLY100", discountType: "percent", value: 100, appliesTo: "all", maxUses: 500, isActive: true, description: "100% Free Unlock Demo Coupon" } },
      { upsert: true }
    );
    await Coupon.findOneAndUpdate(
      { code: "LAUNCH20" },
      { $setOnInsert: { code: "LAUNCH20", discountType: "percent", value: 20, appliesTo: "all", maxUses: 1000, description: "20% Off Platform Plans" } },
      { upsert: true }
    );

    await Setting.findOneAndUpdate(
      { key: "platform_commission_pct" },
      { $setOnInsert: { key: "platform_commission_pct", value: 15, description: "Commission % retained by BusinessAlly escrow on consultancy bookings" } },
      { upsert: true }
    );

    const cmsItems = [
      { section: "service", title: "Business Advisory & Strategy", subtitle: "GTM playbooks, financial models & strategic planning", body: "End-to-end advisory helping businesses structure growth from idea to scale.", order: 1 },
      { section: "service", title: "Business Listing & Showcase", subtitle: "Verified visibility across founders, partners & enterprises", body: "Publish your business inside our curated executive marketplace with work-email verification.", order: 2 },
      { section: "service", title: "1:1 Specialist Consultancy", subtitle: "Vetted fractional CFOs, GTM leads & corporate counsel", body: "Book privacy-protected 1:1 sessions with automatic Google Meet / Zoom generation.", order: 3 },
      { section: "service", title: "Co-Founder & Leadership Matching", subtitle: "Connect with CTOs, CFOs, CXOs & functional partners", body: "Strictly separated executive network excluding founder-titled noise.", order: 4 },
      { section: "testimonial", title: "Kavya Nair", subtitle: "Founder & CEO, KavyaFin Treasury", body: "BusinessAlly helped us connect with fractional CFOs, enterprise advisors, and key leaders in half the time.", order: 1 },
      { section: "testimonial", title: "Pranav Joshi", subtitle: "CTO & Tech Leader", body: "Clean executive profiles, verified businesses, and zero spam. It feels like a console built for serious operators.", order: 2 },
      { section: "testimonial", title: "Dr. Meera Iyer", subtitle: "Ex-McKinsey Strategy Advisor", body: "My time-slot scheduler, masked contact protection, and automated escrow payouts make advisory effortless.", order: 3 },
      { section: "faq", title: "How do outreach credits work?", subtitle: "Outreach", body: "Credits follow a transparent one-time unlock model: Top Tier (10 credits), Mid Tier (5 credits), and Entry Tier (2 credits). Once unlocked, follow-ups to the same contact & channel are free.", order: 1 },
      { section: "faq", title: "Why is a work email required for new businesses?", subtitle: "Verification", body: "To protect ecosystem trust and keep the BusinessAlly marketplace authentic, new business accounts and submissions must use an official company domain. Custom domains hosted on Google Workspace or Zoho Mail are fully supported.", order: 2 },
      { section: "faq", title: "When do consultancy meeting links unlock?", subtitle: "Consultancy", body: "Meeting links (Google Meet or Zoom) are automatically generated by our scheduler and unlocked 5 minutes before the scheduled start time for both client and consultant.", order: 3 },
      { section: "partner", title: "Iyer Growth Advisory", subtitle: "Advisory Partner", order: 1 },
      { section: "partner", title: "Chawla Legal Counsel", subtitle: "Legal Partner", order: 2 },
      { section: "partner", title: "CFO Desk India", subtitle: "Finance Partner", order: 3 },
      { section: "partner", title: "ScaleAgency", subtitle: "Growth Partner", order: 4 },
      { section: "career", title: "Senior Full-Stack Engineer (Next.js + Node)", subtitle: "Bengaluru / Hybrid · Full-Time", body: "Build real-time collaboration tools and executive workflows serving Indian businesses and advisors.", order: 1 },
      { section: "career", title: "Community & Partnerships Associate", subtitle: "Mumbai · Full-Time", body: "Curate business onboarding, events, and executive advisory programs across India.", order: 2 },
    ];

    for (const item of cmsItems) {
      await CmsContent.findOneAndUpdate(
        { section: item.section, title: item.title },
        { $setOnInsert: item },
        { upsert: true }
      );
    }

    // Seed sample escrow payment & payout for admin analytics realism
    const existingPay = await Payment.countDocuments();
    if (existingPay === 0) {
      const p1 = await Payment.create({
        userId: userMap.business._id,
        purpose: "business_plan",
        planId: "biz-growth",
        description: "Growth Accelerator Pack (1,500 credits + 1 slot)",
        baseAmountInr: 7000,
        discountInr: 0,
        amountInr: 7000,
        commissionPct: 100,
        commissionInr: 7000,
        netPayableInr: 0,
        status: "paid",
        paidAt: new Date(Date.now() - 3 * 86400000),
      });
      await Payment.create({
        userId: userMap.client._id,
        purpose: "consultancy_booking",
        description: "1:1 Consultation with Dr. Meera Iyer",
        baseAmountInr: 4500,
        discountInr: 0,
        amountInr: 4500,
        commissionPct: 15,
        commissionInr: 675,
        netPayableInr: 3825,
        payeeUserId: userMap.consultant._id,
        status: "paid",
        paidAt: new Date(Date.now() - 2 * 86400000),
      });
      await Payout.create({
        recipientUserId: userMap.consultant._id,
        recipientRole: "consultant",
        grossAmountInr: 4500,
        commissionInr: 675,
        netAmountInr: 3825,
        weekLabel: "2026-W52",
        paymentIds: [p1._id],
        status: "pending",
        referenceNote: "Scheduled weekly escrow settlement",
      });
    }
  }

  // Seed diverse Investors network for all types of businesses (SMEs, D2C, Manufacturing, SaaS, etc.)
  if (!DRY_RUN) {
    const seedInvestors = [
      {
        userId: userMap.investor?._id,
        name: "Meridian Growth Capital",
        type: "VC Firm",
        email: "investor@meridianventures.in",
        location: "Mumbai, India",
        geographicPreferences: ["India", "Southeast Asia", "Global"],
        thesis: "Backing capital-efficient B2B SaaS, FinTech infrastructure, and high-margin SME-enabling platforms from Early Revenue through Scale-Up.",
        industries: ["SaaS & Enterprise", "FinTech", "AI & Machine Learning", "Logistics & Supply Chain"],
        stages: ["Pre-Seed", "Seed", "Series A"],
        focusLifecycleStages: ["Early Revenue", "Growth", "Scale-Up"],
        ticketSize: { min: 2500000, max: 50000000 },
        portfolio: ["PayGrid", "FleetFlow", "LedgerBox"],
        dealsCompleted: 18,
        isGlobalPartner: true,
        isVerified: true,
      },
      {
        name: "Ananya Kapoor",
        type: "Angel Investor",
        email: "ananya.kapoor@angels.in",
        location: "Bengaluru, India",
        geographicPreferences: ["India"],
        thesis: "Former D2C operator writing first cheques in consumer brands, food & beverage, health, and retail-tech businesses.",
        industries: ["E-Commerce & D2C", "Food & Beverage", "HealthTech", "Travel & Hospitality"],
        stages: ["Pre-Seed", "Seed"],
        focusLifecycleStages: ["MVP", "Pre-Revenue", "Early Revenue"],
        ticketSize: { min: 500000, max: 5000000 },
        portfolio: ["PureCraft", "UrbanBrew"],
        dealsCompleted: 11,
        isVerified: true,
      },
      {
        name: "Surya Family Office",
        type: "Family Office",
        email: "deals@suryafamilyoffice.in",
        location: "Delhi NCR, India",
        geographicPreferences: ["India", "Middle East"],
        thesis: "Long-term patient capital for profitable manufacturing, agri-business, logistics, and clean-energy enterprises.",
        industries: ["Manufacturing & Industrial", "AgriTech", "CleanTech & Climate", "Logistics & Supply Chain"],
        stages: ["Series A", "Series B", "Strategic Round"],
        focusLifecycleStages: ["Profitable", "Scale-Up", "Mature"],
        ticketSize: { min: 10000000, max: 150000000 },
        portfolio: ["VayuGrid", "KisanColdChain"],
        dealsCompleted: 9,
        isGlobalPartner: true,
        isVerified: true,
      },
      {
        name: "Velocity RBF Capital",
        type: "Revenue-Based Financing (RBF)",
        email: "underwriting@velocityrbf.in",
        location: "Pune, India",
        geographicPreferences: ["India"],
        thesis: "Non-dilutive revenue-based growth financing for profitable D2C brands, SaaS, and recurring-revenue service businesses.",
        industries: ["E-Commerce & D2C", "SaaS & Enterprise", "EdTech", "Media & Creator Economy"],
        stages: ["Debt Financing", "Bootstrapped"],
        focusLifecycleStages: ["Early Revenue", "Growth", "Profitable"],
        ticketSize: { min: 1000000, max: 25000000 },
        portfolio: ["CraftNest", "LearnLoop"],
        dealsCompleted: 42,
        isVerified: true,
      },
      {
        name: "Pragati MSME Credit Fund",
        type: "Bank / NBFC",
        email: "credit@pragatimsme.in",
        location: "Ahmedabad, India",
        geographicPreferences: ["India"],
        thesis: "Working capital and equipment expansion loans tailored for registered manufacturing, wholesale, and regional enterprises.",
        industries: ["Manufacturing & Industrial", "Food & Beverage", "PropTech & Real Estate", "AgriTech"],
        stages: ["Debt Financing"],
        focusLifecycleStages: ["Early Revenue", "Growth", "Profitable", "Mature"],
        ticketSize: { min: 2500000, max: 100000000 },
        portfolio: [],
        dealsCompleted: 120,
        isVerified: true,
      },
      {
        name: "Horizon Impact Syndicate",
        type: "Syndicate",
        email: "leads@horizonsyndicate.in",
        location: "Hyderabad, India",
        geographicPreferences: ["India", "Global"],
        thesis: "Operator-led syndicate backing HealthTech, CleanTech, Mobility/EV, and EdTech businesses solving real-world Indian challenges.",
        industries: ["HealthTech", "CleanTech & Climate", "Mobility & EV", "EdTech"],
        stages: ["Seed", "Series A"],
        focusLifecycleStages: ["MVP", "Early Revenue", "Growth"],
        ticketSize: { min: 1500000, max: 20000000 },
        portfolio: ["MedBridge", "VoltFleet"],
        dealsCompleted: 14,
        isVerified: false,
      },
    ];
    for (const inv of seedInvestors) {
      await Investor.findOneAndUpdate(
        { name: inv.name },
        { $setOnInsert: inv },
        { upsert: true, new: true }
      );
    }

    // Seed sample investor bids if none exist
    if (userMap.investor && (await Bid.countDocuments()) === 0) {
      const sampleBiz = await Business.findOne({ status: "approved" }).lean();
      if (sampleBiz) {
        await Bid.create({
          businessId: sampleBiz._id,
          investorUserId: userMap.investor._id,
          investorName: "Meridian Growth Capital",
          investorEmail: userMap.investor.email,
          investorType: "VC Firm",
          organization: "Meridian Growth Capital",
          location: "Mumbai, India",
          amountInr: 2500000,
          equityPct: 2.5,
          bidType: "Equity",
          stageInterest: sampleBiz.lifecycleStage,
          message: "Strong SME traction — interested in leading a diligence call this week.",
          source: "investor",
          status: "connected",
        });
        await Business.updateOne(
          { _id: sampleBiz._id },
          { $set: { bidCount: 1, totalBidAmountInr: 2500000 } }
        );
      }
    }
  }

  console.log("[SEED] Complete!");
  process.exit(0);
}

run().catch((err) => {
  console.error("[SEED:ERR]", err);
  process.exit(1);
});
