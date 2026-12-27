"use client";

import React from "react";
import { PanelAccessGate, PanelShell } from "@/components/PanelShell";
import { PanelCreditsView } from "@/components/PanelCreditsView";
import { CLIENT_NAV } from "@/lib/panel-nav";

export default function ClientCreditsPage() {
  return (
    <PanelAccessGate allowedRoles={["client", "admin"]} panelTitle="User / Client Panel">
      <PanelShell title="Client Panel" subtitle="Credits & Plans" links={CLIENT_NAV}>
        <PanelCreditsView />
      </PanelShell>
    </PanelAccessGate>
  );
}
