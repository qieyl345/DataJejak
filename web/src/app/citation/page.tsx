import type { Metadata } from "next";
import { OfficialCitation } from "@/components/OfficialCitation";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Citation" };

export default function CitationPage() {
  return (
    <SiteFrame>
      <OfficialCitation />
    </SiteFrame>
  );
}
