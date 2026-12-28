"use client";

import React from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PanelCreditsView } from "@/components/PanelCreditsView";
import { PARTNER_NAV } from "@/lib/panel-nav";

export default function PartnerCreditsPage() {
  return (
    <PanelAccessGate allowedRoles={["partner", "admin"]} panelTitle="Business Partner Panel">
      <PanelShell title="Partner Panel" subtitle="Plans & Credits" links={PARTNER_NAV}>
        <PanelCreditsView />
      </PanelShell>
    </PanelAccessGate>
  );
}
