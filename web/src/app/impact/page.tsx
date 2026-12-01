import type { Metadata } from "next";
import { OfficialImpact } from "@/components/OfficialImpact";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Impact" };

export default function ImpactPage() {
  return (
    <SiteFrame>
      <OfficialImpact />
    </SiteFrame>
  );
}
