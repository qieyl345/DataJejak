import type { Metadata } from "next";
import { OfficialCompare } from "@/components/OfficialCompare";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Compare snapshots" };

export default function ComparePage() {
  return (
    <SiteFrame>
      <header className="page-intro">
        <div>
          <h1>Compare snapshots</h1>
          <p className="lede">
            Select two saved versions to inspect changed rows, fields, and matching-period values.
          </p>
        </div>
        <p className="page-code">
          Comparison key
          <strong className="mono">date + series</strong>
        </p>
      </header>
      <OfficialCompare />
    </SiteFrame>
  );
}
