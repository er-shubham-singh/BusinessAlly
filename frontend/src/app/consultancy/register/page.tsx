"use client";

import { useEffect } from "react";
import { PageLoader } from "@/components/ui/Loader";

export default function ConsultancyRegisterRedirect() {
  useEffect(() => {
    window.location.replace("/consultancy-panel/profile");
  }, []);

  return <PageLoader title="Opening Consultancy Panel" subtitle="Redirecting to your advisor workspace..." fullScreen />;
}
