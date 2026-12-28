export const LIFECYCLE_STAGES = [
  "Idea", "MVP", "Pre-Revenue", "Early Revenue", "Growth", "Profitable", "Scale-Up", "Mature",
];

export const FUNDING_ROUNDS = [
  "Bootstrapped", "Pre-Seed", "Seed", "Series A", "Series B", "Series C+",
  "Debt Financing", "Grant / Non-Dilutive", "Strategic Round",
];

export const INDUSTRIES = [
  "SaaS & Enterprise", "FinTech", "HealthTech", "EdTech", "E-Commerce & D2C",
  "AI & Machine Learning", "CleanTech & Climate", "AgriTech", "Logistics & Supply Chain",
  "PropTech & Real Estate", "DeepTech & Robotics", "Media & Creator Economy",
  "Food & Beverage", "Manufacturing & Industrial", "Cybersecurity",
  "Web3 & Blockchain", "Mobility & EV", "HRTech", "LegalTech", "Travel & Hospitality",
  "Accounting & CPA", "Tax & Audit Services", "Financial Advisory", "Business Consulting", "Legal & Law Firms",
  "IT & Tech Services", "Telecommunications", "Computer Hardware", "Gaming & Interactive",
  "Telehealth & Healthcare SaaS", "Mental Health Care", "Wellness & Fitness", "Pharma & Medical Devices",
  "Real Estate Loans & Mortgages", "Property Management", "Real Estate Development",
  "Real Estate Investment & REITs", "Construction & Building Materials", "Real Estate Agents & Brokers",
  "Marketing & Advertising", "Public Relations & Communications", "Market Research",
];

export const CONSULTANT_EXPERTISE_FIELDS = [
  "Fundraising & Pitch Decks", "Financial Modeling & CFO", "Go-To-Market & Growth",
  "Legal, Compliance & ESOP", "Product Strategy & UX", "Engineering & Architecture",
  "Sales & Enterprise BD", "HR, Hiring & Culture", "Taxation & GST Advisory",
  "M&A & Corporate Strategy", "Brand & Performance Marketing", "Operations & Supply Chain",
];

export const COFOUNDER_CATEGORIES = [
  "Tech & Product", "Growth & Sales", "Finance & Ops", "Design & Brand", "Agency & Leadership", "Domain Expert",
];

export const COFOUNDER_ROLES = [
  "CTO / IT Head", "VP Engineering", "CFO & Finance Lead", "CXO Executive",
  "CEO", "COO", "Owner", "Director", "Agency Owner", "Design Director", "Head of Growth",
];

export const COURSE_CATEGORIES = [
  "Business Strategy", "Financial Mastery", "Product & Tech",
  "Growth & Marketing", "Legal & Compliance", "Sales & Negotiation", "Leadership & Ops",
];

export const EVENT_TYPES = [
  "Founder Meetup", "Pitch Day", "Business Roundtable", "Workshop",
  "Webinar", "Demo Day", "Networking Mixer", "Masterclass",
];

export const BLOG_CATEGORIES = [
  "Business Strategy", "Market Insights", "Founder Playbooks", "Legal & Tax",
  "Growth Strategy", "Product & AI", "Case Studies",
];

export const BID_TYPES = ["Equity", "SAFE", "Convertible Note", "Debt", "Revenue Share"];

export const BID_STATUSES = [
  { value: "open", label: "Bidding Open", badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  { value: "closing_soon", label: "Closing Soon", badgeClass: "border-amber-200 bg-amber-50 text-amber-800" },
  { value: "closed", label: "Bidding Closed", badgeClass: "border-slate-200 bg-slate-100 text-slate-600" },
];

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

export const AUDIENCE_OPTIONS = [
  { id: "all", label: "All Users" },
  { id: "business", label: "Businesses / Startups" },
  { id: "investor", label: "Investors" },
  { id: "consultant", label: "Consultants" },
  { id: "client", label: "Users / Clients" },
  { id: "none", label: "Don't Notify" },
];
