import type { Metadata } from "next";
import { DemoImpactExperience } from "@/components/DemoImpactExperience";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Synthetic impact example" };

export default function DemoImpactPage() {
  return (
    <SiteFrame demo>
      <DemoImpactExperience />
    </SiteFrame>
  );
}
