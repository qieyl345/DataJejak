import type { Metadata } from "next";
import { DemoExperience } from "@/components/DemoExperience";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Synthetic demo" };

export default function DemoPage() {
  return (
    <SiteFrame demo>
      <DemoExperience />
    </SiteFrame>
  );
}
