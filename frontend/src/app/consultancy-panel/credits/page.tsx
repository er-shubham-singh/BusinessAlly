"use client";

import React from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PanelCreditsView } from "@/components/PanelCreditsView";
import { CONSULTANT_NAV } from "@/lib/panel-nav";

export default function ConsultantCreditsPage() {
  return (
    <PanelAccessGate allowedRoles={["consultant", "admin"]} panelTitle="Consultant Dashboard">
      <PanelShell title="Consultant Panel" subtitle="Credits & Plans" links={CONSULTANT_NAV}>
        <PanelCreditsView />
      </PanelShell>
    </PanelAccessGate>
  );
}
