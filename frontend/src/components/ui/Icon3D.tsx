"use client";

import React from "react";

export type Icon3DMotion =
  | "clock"
  | "globe"
  | "rocket"
  | "handshake"
  | "briefcase"
  | "building"
  | "sparkles"
  | "graduation"
  | "layers"
  | "users"
  | "none";

type Palette = "pine" | "sage" | "emerald" | "amber" | "dark";
type Size = "sm" | "md" | "lg";

const PALETTES: Record<Palette, string> = {
  pine: "from-[#1d5744] via-[#0f3d2f] to-[#061f18] text-[#dce4c9] border-[#9ee0b5]/30 shadow-[0_8px_18px_-8px_rgba(10,46,36,0.6),inset_0_1px_0_rgba(255,255,255,0.28)]",
  sage: "from-[#eef3e8] via-[#dce4c9] to-[#c4d1ad] text-[#0a2e24] border-white/80 shadow-[0_8px_16px_-8px_rgba(10,46,36,0.32),inset_0_1.5px_0_rgba(255,255,255,0.9)]",
  emerald: "from-[#2f8b66] via-[#1d5744] to-[#0d3326] text-white border-[#9ee0b5]/40 shadow-[0_8px_18px_-8px_rgba(29,87,68,0.55),inset_0_1px_0_rgba(255,255,255,0.35)]",
  amber: "from-[#fde68a] via-[#f59e0b] to-[#b45309] text-[#0a2e24] border-amber-100/70 shadow-[0_8px_18px_-8px_rgba(180,83,9,0.48),inset_0_1px_0_rgba(255,255,255,0.6)]",
  dark: "from-white/20 via-white/10 to-white/5 text-[#dce4c9] border-white/25 shadow-[0_10px_20px_-8px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md",
};

const SIZES: Record<Size, string> = {
  sm: "h-10 w-10 rounded-xl",
  md: "h-12 w-12 rounded-2xl",
  lg: "h-14 w-14 rounded-2xl",
};

const MOTION_CLASSES: Record<Icon3DMotion, string> = {
  clock: "pw-m-clock",
  globe: "pw-m-globe",
  rocket: "pw-m-rocket",
  handshake: "pw-m-handshake",
  briefcase: "pw-m-briefcase",
  building: "pw-m-building",
  sparkles: "pw-m-sparkles",
  graduation: "pw-m-graduation",
  layers: "pw-m-layers",
  users: "pw-m-users",
  none: "",
};

export function Icon3D({
  children,
  motion = "none",
  color = "pine",
  size = "md",
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  motion?: Icon3DMotion;
  color?: Palette;
  size?: Size;
  delay?: number;
  className?: string;
}) {
  return (
    <span className={`pw-3d-stage relative inline-flex shrink-0 items-center justify-center ${className}`}>
      <span
        className={`pw-3d-tile relative inline-flex items-center justify-center overflow-hidden border bg-gradient-to-br transition-transform duration-300 ${SIZES[size]} ${PALETTES[color]}`}
      >
        {/* Top glossy 3D highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent"
        />

        {/* Building-only window light sheen */}
        {motion === "building" && (
          <span
            aria-hidden="true"
            className="pw-m-building-sheen pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#9ee0b5]/35 via-white/25 to-transparent"
            style={{ animationDelay: `${delay}s` }}
          />
        )}

        {/* Clock-only circular timer sweep + needle inside */}
        {motion === "clock" && (
          <span
            aria-hidden="true"
            className="pw-m-clock-ring pointer-events-none absolute inset-[2px] rounded-[inherit]"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg 285deg, rgba(158,224,181,0.5) 345deg, rgba(255,255,255,0.85) 360deg)",
              animationDelay: `${delay}s`,
            }}
          />
        )}

        <span
          className={`pw-3d-glyph relative z-10 flex items-center justify-center ${MOTION_CLASSES[motion]}`}
          style={{ animationDelay: `${delay}s` }}
        >
          {children}
        </span>
      </span>
    </span>
  );
}
