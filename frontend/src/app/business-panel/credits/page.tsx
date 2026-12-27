"use client";

import React from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PanelCreditsView } from "@/components/PanelCreditsView";
import { BUSINESS_NAV } from "@/lib/panel-nav";

export default function BusinessCreditsPage() {
  return (
    <PanelAccessGate allowedRoles={["business", "admin"]} panelTitle="Business / Startup Panel">
      <PanelShell title="Business Panel" subtitle="Plans & Credits" links={BUSINESS_NAV}>
        <PanelCreditsView />
      </PanelShell>
    </PanelAccessGate>
  );
}
