"use client";

import React from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PanelCreditsView } from "@/components/PanelCreditsView";
import { INVESTOR_NAV } from "@/lib/panel-nav";

export default function InvestorCreditsPage() {
  return (
    <PanelAccessGate allowedRoles={["investor", "admin"]} panelTitle="Investor Panel">
      <PanelShell title="Investor Panel" subtitle="Credits & Plans" links={INVESTOR_NAV}>
        <PanelCreditsView />
      </PanelShell>
    </PanelAccessGate>
  );
}
