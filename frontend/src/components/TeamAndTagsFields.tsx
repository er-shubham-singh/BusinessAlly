"use client";

import React, { useState } from "react";
import { Plus, Tag, Trash2, Users, X } from "lucide-react";

export interface TeamMemberInput {
  name: string;
  role: string;
  email: string;
  linkedin: string;
  bio: string;
  isCustom?: boolean;
}

const LEADERSHIP_ROLES = [
  { value: "Head of Marketing", label: "Head of Marketing" },
  { value: "Head of Product", label: "Head of Product" },
  { value: "Head of Tech (CTO)", label: "Head of Tech (CTO)" },
  { value: "Head of Operations", label: "Head of Operations" },
  { value: "Head of Sales", label: "Head of Sales" },
  { value: "Head of Finance (CFO)", label: "Head of Finance (CFO)" },
];

const PRESET_ROLE_VALUES = LEADERSHIP_ROLES.map((r) => r.value);
const SUGGESTED_TAGS = ["B2B", "SaaS", "D2C", "Consulting", "Enterprise", "AI", "Export", "MadeInIndia"];

export function TeamAndTagsFields({
  team = [],
  onTeamChange,
  tags = [],
  onTagsChange,
}: {
  team: TeamMemberInput[];
  onTeamChange: (next: TeamMemberInput[]) => void;
  tags: string[];
  onTagsChange: (next: string[]) => void;
}) {
  const [tagInput, setTagInput] = useState("");

  function addRoleMember(roleValue: string) {
    onTeamChange([
      ...team,
      {
        role: roleValue === "__custom__" ? "" : roleValue,
        name: "",
        email: "",
        linkedin: "",
        bio: "",
        isCustom: roleValue === "__custom__",
      },
    ]);
  }

  function updateMember(index: number, patch: Partial<TeamMemberInput>) {
    onTeamChange(team.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  function removeMember(index: number) {
    onTeamChange(team.filter((_, i) => i !== index));
  }

  function commitTag(raw: string) {
    const cleaned = String(raw || "").trim().replace(/^#+/, "").slice(0, 32);
    if (!cleaned || tags.length >= 15) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      onTagsChange([...tags, cleaned]);
    }
    setTagInput("");
  }

  const unusedSuggestions = SUGGESTED_TAGS.filter(
    (s) => !tags.some((t) => t.toLowerCase() === s.toLowerCase())
  );

  const inputCls =
    "mt-1 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#1d5744] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

  return (
    <div className="space-y-5">
      {/* Leadership & Department Heads */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eef1e8] text-[#0a2e24]">
            <Users size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-100">Leadership &amp; Department Heads</p>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                Optional
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Tap a role to add their name, email, LinkedIn profile, and short experience note.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {LEADERSHIP_ROLES.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => addRoleMember(item.value)}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#c8d4b4] bg-[#eef1e8]/70 px-3 text-[11px] font-semibold text-[#0a2e24] hover:bg-[#dce4c9]"
            >
              <Plus size={11} /> {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => addRoleMember("__custom__")}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-3 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus size={11} /> Custom Role
          </button>
        </div>

        {team.length > 0 && (
          <div className="mt-4 space-y-3">
            {team.map((member, idx) => {
              const isCustomRole = member.isCustom || (member.role && !PRESET_ROLE_VALUES.includes(member.role));
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 bg-[#faf8f4] p-3.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 pb-2 dark:border-slate-800">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#1d5744]">
                      Team Member #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeMember(idx)}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Role / Designation *
                      <select
                        value={isCustomRole ? "__custom__" : member.role || "Head of Marketing"}
                        onChange={(e) => {
                          if (e.target.value === "__custom__") {
                            updateMember(idx, { role: "", isCustom: true });
                          } else {
                            updateMember(idx, { role: e.target.value, isCustom: false });
                          }
                        }}
                        className={inputCls}
                      >
                        {LEADERSHIP_ROLES.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                        <option value="__custom__">Custom Role...</option>
                      </select>
                      {isCustomRole && (
                        <input
                          value={member.role}
                          onChange={(e) => updateMember(idx, { role: e.target.value, isCustom: true })}
                          placeholder="e.g., COO, Head of Partnerships"
                          className={inputCls}
                        />
                      )}
                    </label>
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Full Name *
                      <input
                        value={member.name}
                        onChange={(e) => updateMember(idx, { name: e.target.value })}
                        placeholder="e.g., Priya Sharma"
                        className={inputCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Email Address
                      <input
                        type="email"
                        value={member.email}
                        onChange={(e) => updateMember(idx, { email: e.target.value })}
                        placeholder="priya@company.com"
                        className={inputCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      LinkedIn Profile URL
                      <input
                        value={member.linkedin}
                        onChange={(e) => updateMember(idx, { linkedin: e.target.value })}
                        placeholder="https://linkedin.com/in/..."
                        className={inputCls}
                      />
                    </label>
                    <label className="text-[11px] font-semibold text-slate-700 sm:col-span-2 dark:text-slate-300">
                      Experience / Short Note
                      <input
                        value={member.bio}
                        onChange={(e) => updateMember(idx, { bio: e.target.value })}
                        placeholder="e.g., 8 years scaling B2B operations and growth"
                        className={inputCls}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Discovery Tags */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eef1e8] text-[#1d5744]">
            <Tag size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-[#0a2e24] dark:text-slate-100">Discovery Tags &amp; Keywords</p>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 tabular-nums">
                {tags.length}/15
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Add keywords so partners and clients discover your business faster.</p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                commitTag(tagInput);
              } else if (e.key === "Backspace" && !tagInput && tags.length > 0) {
                onTagsChange(tags.slice(0, -1));
              }
            }}
            maxLength={32}
            placeholder="Type a tag (e.g., B2B, SaaS, Export) and press Enter..."
            className="h-10 flex-1 rounded-lg border border-slate-200 bg-[#faf8f4] px-3 text-xs outline-none focus:border-[#1d5744] focus:bg-white dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            type="button"
            onClick={() => commitTag(tagInput)}
            disabled={!tagInput.trim() || tags.length >= 15}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-[#0a2e24] px-4 text-xs font-semibold text-white hover:bg-[#124034] disabled:opacity-45"
          >
            <Plus size={13} /> Add Tag
          </button>
        </div>

        {unusedSuggestions.length > 0 && tags.length < 15 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Quick add:</span>
            {unusedSuggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => commitTag(item)}
                className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-[#faf8f4] px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-[#1d5744] hover:bg-[#eef1e8] hover:text-[#0a2e24]"
              >
                <Plus size={10} /> {item}
              </button>
            ))}
          </div>
        )}

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-[#c8d4b4] bg-[#eef1e8] px-2.5 py-1 text-[11px] font-semibold text-[#0a2e24]"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => onTagsChange(tags.filter((t) => t !== tag))}
                  aria-label={`Remove tag ${tag}`}
                  className="rounded-full p-0.5 text-[#0a2e24] hover:bg-rose-100 hover:text-rose-600"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
