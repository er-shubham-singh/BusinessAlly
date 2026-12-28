export const USER_ROLES = ["business", "investor", "consultant", "partner", "client", "admin"];

export const PUBLIC_REGISTER_ROLES = ["business", "investor", "consultant", "partner", "client"];

export const PARTNER_TYPES = [
  { id: "idea_and_capital", label: "Idea & Capital (Silent Partner)" },
  { id: "operator_to_join", label: "Join & Operate a Business" },
  { id: "both", label: "Both — Invest & Collaborate" },
];

export const BUSINESS_LISTING_FEE_INR = 3000;

export const BID_TYPES = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];

export const BID_STATUSES = ["open", "closing_soon", "closed"];

export const INVESTMENT_BID_STATUSES = ["pending", "reviewed", "connected", "invested", "declined"];

export const INVESTOR_TYPE_GROUPS = [
  {
    group: "Early-Stage & Individual",
    types: [
      "Angel Investor",
      "Super Angel",
      "Angel Network",
      "Syndicate",
      "Friends & Family",
    ],
  },
  {
    group: "Institutional & Venture Funds",
    types: [
      "VC Firm",
      "Micro VC",
      "Growth Equity",
      "Private Equity (PE)",
      "Post-IPO / Public Equity",
      "Secondary Market Investor",
      "Hedge Fund",
      "Sovereign Wealth Fund",
    ],
  },
  {
    group: "Corporate & Strategic",
    types: [
      "Corporate Investor",
      "Corporate VC (CVC)",
      "Strategic Investor",
    ],
  },
  {
    group: "Wealth & Allocators",
    types: [
      "Family Office",
      "Endowment / Foundation",
      "Pension Fund",
      "Fund of Funds",
    ],
  },
  {
    group: "Ecosystem & Alternative Capital",
    types: [
      "Accelerator / Incubator",
      "Venture Studio",
      "Crowdfunding Platform",
      "Venture Debt",
      "Convertible Note Investor",
      "Crypto / Web3 Fund",
      "Revenue-Based Financing (RBF)",
      "Impact Investor",
      "Government / Grant Agency",
      "Non-Equity / Ecosystem Support",
      "Bank / NBFC",
    ],
  },
];

export const INVESTOR_TYPES = INVESTOR_TYPE_GROUPS.flatMap((g) => g.types);

export const LIFECYCLE_STAGES = [
  "Idea",
  "MVP",
  "Pre-Revenue",
  "Early Revenue",
  "Growth",
  "Profitable",
  "Scale-Up",
  "Mature",
];

export const FUNDING_ROUNDS = [
  "Bootstrapped",
  "Pre-Seed",
  "Seed",
  "Series A",
  "Series B",
  "Series C+",
  "Debt Financing",
  "Grant / Non-Dilutive",
  "Strategic Round",
];

export const INDUSTRIES = [
  "SaaS & Enterprise",
  "FinTech",
  "HealthTech",
  "EdTech",
  "E-Commerce & D2C",
  "AI & Machine Learning",
  "CleanTech & Climate",
  "AgriTech",
  "Logistics & Supply Chain",
  "PropTech & Real Estate",
  "DeepTech & Robotics",
  "Media & Creator Economy",
  "Food & Beverage",
  "Manufacturing & Industrial",
  "Cybersecurity",
  "Web3 & Blockchain",
  "Mobility & EV",
  "HRTech",
  "LegalTech",
  "Travel & Hospitality",
  "Accounting & CPA",
  "Tax & Audit Services",
  "Financial Advisory",
  "Business Consulting",
  "Legal & Law Firms",
  "IT & Tech Services",
  "Telecommunications",
  "Computer Hardware",
  "Gaming & Interactive",
  "Telehealth & Healthcare SaaS",
  "Mental Health Care",
  "Wellness & Fitness",
  "Pharma & Medical Devices",
  "Real Estate Loans & Mortgages",
  "Property Management",
  "Real Estate Development",
  "Real Estate Investment & REITs",
  "Construction & Building Materials",
  "Real Estate Agents & Brokers",
  "Marketing & Advertising",
  "Public Relations & Communications",
  "Market Research",
];

export const LOW_CREDIT_THRESHOLD = 20;

export const CONSULTANT_FREE_JOIN_PLAN = {
  id: "con-free",
  name: "Free Join Starter",
  amountInr: 0,
  credits: 100,
  badge: "Free on Signup",
  features: [
    "100 Free Credits on Account Creation",
    "Submit Consultant Profile for Approval",
    "Accept Paid 1:1 Bookings (Weekly Payouts)",
    "One-Time Credit Unlock for Details & Chat",
  ],
};

export const CREDIT_PACKS_BY_ROLE = {
  business: [
    {
      id: "biz-basic",
      name: "Basic Plan",
      amountInr: 3000,
      projectSlots: 1,
      credits: 500,
      badge: "",
      features: [
        "1 Verified Business Listing Slot",
        "500 Outreach Credits",
        "List Products & Services Catalog",
        "Verified Badge & Standard Placement",
        "One-Time Chat & Email Unlocks",
      ],
    },
    {
      id: "biz-growth",
      name: "Growth Plan",
      amountInr: 7000,
      projectSlots: 3,
      credits: 1500,
      badge: "Most Popular",
      features: [
        "3 Verified Business Listing Slots",
        "1,500 Outreach Credits",
        "Unlimited Products & Services + Pitch Deck",
        "Priority Directory Visibility & Higher Reach",
        "Unlimited Follow-Ups After Unlock",
      ],
    },
    {
      id: "biz-enterprise",
      name: "Enterprise Plan",
      amountInr: 10000,
      projectSlots: 10,
      credits: 3000,
      badge: "Best Value",
      features: [
        "10 Verified Business Listing Slots",
        "3,000 Outreach Credits",
        "Featured Homepage Placement & Highlighted Card",
        "Priority Admin Review & Verification",
        "Dedicated Onboarding & Growth Support",
      ],
    },
  ],
  investor: [
    {
      id: "inv-starter",
      name: "Deal Explorer Pack",
      amountInr: 3000,
      projectSlots: 0,
      credits: 500,
      badge: "",
      features: [
        "500 Outreach Credits",
        "Direct Business & Founder Outreach",
        "Unlimited Bidding on Verified Listings",
        "Zero Follow-Up Cost After Unlock",
      ],
    },
    {
      id: "inv-active",
      name: "Active Angel Pack",
      amountInr: 7000,
      projectSlots: 0,
      credits: 1500,
      badge: "Most Popular",
      features: [
        "1,500 Outreach Credits",
        "Priority Deal Room Inquiries",
        "Verified Investor Profile Badge",
        "Live Competing Bid Alerts",
      ],
    },
    {
      id: "inv-fund",
      name: "Syndicate & Fund Pack",
      amountInr: 10000,
      projectSlots: 0,
      credits: 3000,
      badge: "Best Value",
      features: [
        "3,000 Outreach Credits",
        "Unlimited Portfolio Analytics",
        "Direct Advisory & Founder Chat",
        "Dedicated Deal Desk Support",
      ],
    },
  ],
  consultant: [
    {
      id: "con-basic",
      name: "Practice Starter",
      amountInr: 3000,
      projectSlots: 0,
      credits: 500,
      badge: "",
      features: ["500 Outreach Credits", "Lead Outreach Unlock", "Profile Visibility"],
    },
    {
      id: "con-growth",
      name: "Advisory Growth",
      amountInr: 7000,
      projectSlots: 0,
      credits: 1500,
      badge: "Most Popular",
      features: ["1,500 Outreach Credits", "Featured Advisor Badge", "Faster Payout Window"],
    },
    {
      id: "con-partner",
      name: "Partner Studio",
      amountInr: 10000,
      projectSlots: 0,
      credits: 3000,
      badge: "Best Value",
      features: ["3,000 Outreach Credits", "Top Search Placement", "Concierge Support"],
    },
  ],
  partner: [
    {
      id: "ptr-starter",
      name: "Partner Starter",
      amountInr: 3000,
      projectSlots: 0,
      credits: 500,
      badge: "",
      features: [
        "500 Outreach Credits",
        "Connect via Email, Chat & WhatsApp",
        "List Idea & Capital or Operator Profile",
        "Zero Follow-Up Cost After Unlock",
      ],
    },
    {
      id: "ptr-growth",
      name: "Active Partner Pack",
      amountInr: 7000,
      projectSlots: 0,
      credits: 1500,
      badge: "Most Popular",
      features: [
        "1,500 Outreach Credits",
        "Priority Partner Directory Badge",
        "Direct WhatsApp & Founder Outreach",
        "Featured in Partner Discovery",
      ],
    },
    {
      id: "ptr-pro",
      name: "Syndicate Partner Pack",
      amountInr: 10000,
      projectSlots: 0,
      credits: 3000,
      badge: "Best Value",
      features: [
        "3,000 Outreach Credits",
        "Unlimited Co-Building Inquiries",
        "Top Placement in Business Partners",
        "Priority Support & Matching",
      ],
    },
  ],
  client: [
    {
      id: "cli-starter",
      name: "Starter Pack",
      amountInr: 3000,
      projectSlots: 0,
      credits: 500,
      badge: "",
      features: ["500 Outreach Credits", "Unlock Verified Emails", "Direct Session Chat"],
    },
    {
      id: "cli-plus",
      name: "Growth Pack",
      amountInr: 7000,
      projectSlots: 0,
      credits: 1500,
      badge: "Most Popular",
      features: ["1,500 Outreach Credits", "Co-Founder & Founder Outreach", "Zero Follow-Up Cost"],
    },
    {
      id: "cli-max",
      name: "Scale Pack",
      amountInr: 10000,
      projectSlots: 0,
      credits: 3000,
      badge: "Best Value",
      features: ["3,000 Outreach Credits", "Priority Advisory Support", "Full Directory Outreach"],
    },
  ],
};

export const AUDIENCE_CATEGORIES = ["all", "business", "investor", "consultant", "partner", "client"];

export const CONSULTANT_EXPERTISE_FIELDS = [
  "Fundraising & Pitch Decks",
  "Financial Modeling & CFO",
  "Go-To-Market & Growth",
  "Legal, Compliance & ESOP",
  "Product Strategy & UX",
  "Engineering & Architecture",
  "Sales & Enterprise BD",
  "HR, Hiring & Culture",
  "Taxation & GST Advisory",
  "M&A & Corporate Strategy",
  "Brand & Performance Marketing",
  "Operations & Supply Chain",
];

export const COURSE_CATEGORIES = [
  "Business Strategy",
  "Financial Mastery",
  "Product & Tech",
  "Growth & Marketing",
  "Legal & Compliance",
  "Sales & Negotiation",
  "Leadership & Ops",
];

export const EVENT_TYPES = [
  "Founder Meetup",
  "Pitch Day",
  "Business Roundtable",
  "Workshop",
  "Webinar",
  "Demo Day",
  "Networking Mixer",
  "Masterclass",
];

export const BLOG_CATEGORIES = [
  "Business Strategy",
  "Market Insights",
  "Founder Playbooks",
  "Legal & Tax",
  "Growth Strategy",
  "Product & AI",
  "Case Studies",
];

export const COFOUNDER_EXCLUDED_ROLE_REGEX = /founder/i;
