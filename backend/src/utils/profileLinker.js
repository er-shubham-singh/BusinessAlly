import { Founder } from "../models/Founder.js";
import { Business } from "../models/Business.js";
import { Consultant } from "../models/Consultant.js";
import { PartnerProfile } from "../models/PartnerProfile.js";
import { User } from "../models/User.js";

/**
 * Automatically links unlinked seeded directory records (Founder, Business,
 * Consultant, PartnerProfile) matching user.email (exact lowercase).
 * Safely backfills blank User profile fields without overwriting user edits.
 */
export async function linkSeededProfilesForUser(user) {
  if (!user || !user._id || !user.email) {
    return {
      linked: { founders: 0, businesses: 0, consultants: 0, partners: 0 },
      profiles: {},
    };
  }

  const cleanEmail = String(user.email).trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return {
      linked: { founders: 0, businesses: 0, consultants: 0, partners: 0 },
      profiles: {},
    };
  }

  const userId = user._id;
  const unlinkedUserId = { $or: [{ userId: null }, { userId: { $exists: false } }] };
  const unlinkedOwnerId = { $or: [{ ownerId: null }, { ownerId: { $exists: false } }] };

  const [founderRes, businessRes, consultantRes, partnerRes] = await Promise.all([
    Founder.updateMany({ email: cleanEmail, ...unlinkedUserId }, { $set: { userId } }).catch(() => ({ modifiedCount: 0 })),
    Business.updateMany({ workEmail: cleanEmail, ...unlinkedOwnerId }, { $set: { ownerId: userId } }).maxTimeMS(6000).catch(() => ({ modifiedCount: 0 })),
    Consultant.updateMany({ email: cleanEmail, ...unlinkedUserId }, { $set: { userId } }).catch(() => ({ modifiedCount: 0 })),
    PartnerProfile.updateMany({ email: cleanEmail, ...unlinkedUserId }, { $set: { userId } }).catch(() => ({ modifiedCount: 0 })),
  ]);

  const [linkedFounders, linkedBusinesses, linkedConsultants, linkedPartner] = await Promise.all([
    Founder.find({ userId }).limit(10).lean(),
    Business.find({ ownerId: userId }).select("name industry city website founderName founderTitle tagline").limit(10).lean(),
    Consultant.find({ userId }).limit(5).lean(),
    PartnerProfile.findOne({ userId }).lean(),
  ]);

  const userPatch = {};
  const primaryFounder = linkedFounders[0] || null;
  const primaryBusiness = linkedBusinesses[0] || null;
  const primaryConsultant = linkedConsultants[0] || null;

  if (!user.companyName) {
    if (primaryBusiness?.name) userPatch.companyName = primaryBusiness.name;
    else if (primaryFounder?.company) userPatch.companyName = primaryFounder.company;
    else if (primaryConsultant?.company) userPatch.companyName = primaryConsultant.company;
  }
  if (!user.title) {
    if (primaryBusiness?.founderTitle) userPatch.title = primaryBusiness.founderTitle;
    else if (primaryFounder?.roleTitle) userPatch.title = primaryFounder.roleTitle;
    else if (primaryConsultant?.currentRole) userPatch.title = primaryConsultant.currentRole;
    else if (linkedPartner?.headline) userPatch.title = linkedPartner.headline;
  }
  if (!user.city) {
    if (primaryBusiness?.city) userPatch.city = primaryBusiness.city;
    else if (primaryFounder?.city) userPatch.city = primaryFounder.city;
    else if (primaryConsultant?.city) userPatch.city = primaryConsultant.city;
    else if (linkedPartner?.city) userPatch.city = linkedPartner.city;
  }
  if (!user.website) {
    if (primaryBusiness?.website) userPatch.website = primaryBusiness.website;
    else if (primaryFounder?.website) userPatch.website = primaryFounder.website;
    else if (primaryConsultant?.websiteUrl || primaryConsultant?.portfolioUrl) {
      userPatch.website = primaryConsultant.websiteUrl || primaryConsultant.portfolioUrl;
    }
  }
  if (!user.bio) {
    if (primaryBusiness?.tagline) userPatch.bio = String(primaryBusiness.tagline).slice(0, 400);
    else if (primaryFounder?.bio) userPatch.bio = String(primaryFounder.bio).slice(0, 400);
    else if (primaryConsultant?.bio) userPatch.bio = String(primaryConsultant.bio).slice(0, 400);
  }

  if (Object.keys(userPatch).length > 0) {
    await User.findByIdAndUpdate(userId, { $set: userPatch }).catch(() => {});
    Object.assign(user, userPatch);
  }

  return {
    linked: {
      founders: founderRes.modifiedCount || 0,
      businesses: businessRes.modifiedCount || 0,
      consultants: consultantRes.modifiedCount || 0,
      partners: partnerRes.modifiedCount || 0,
    },
    profiles: {
      founder: primaryFounder,
      founders: linkedFounders,
      business: primaryBusiness,
      businesses: linkedBusinesses,
      consultant: primaryConsultant,
      partner: linkedPartner,
    },
  };
}
