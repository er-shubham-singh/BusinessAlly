"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BrandLoader } from "@/components/SharedBits";

export default function NewBusinessRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/submit-startup");
  }, [router]);
  return <BrandLoader label="Opening Business Listing Studio..." />;
}
