import type { Metadata } from "next";
import { OfficialDataset } from "@/components/OfficialDataset";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Monthly Trade in Goods" };

export default function DatasetPage() {
  return (
    <SiteFrame>
      <header className="page-intro">
        <div>
          <h1>Monthly Trade in Goods</h1>
          <p className="lede">
            DOSM&apos;s official trade_headline catalogue entry and its web snapshot status.
          </p>
        </div>
        <p className="page-code">
          Dataset ID
          <strong className="mono">trade_headline</strong>
        </p>
      </header>
      <OfficialDataset />
    </SiteFrame>
  );
}
