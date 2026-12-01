import type { Metadata } from "next";
import { OfficialOverview } from "@/components/OfficialOverview";
import { SiteFrame } from "@/components/SiteFrame";

export const metadata: Metadata = { title: "Overview" };

const directionContract =
  "<!-- THESIS: An accession index replaces the default dashboard shell: find the exact source and snapshot before interpreting changes. OWN-WORLD: Cool-grey index stock, graphite ink, cobalt rulework and charts, lime locator tabs, and a small pivot mark; system sans for reading and monospace only for dates, keys, and values. STORY: Locate an official dataset and source, then select two snapshots and inspect aligned values without guessing why data changed. FIRST VIEWPORT: A dated-record index leads with the trade_headline source, its truthful unconfigured status, and visible routes to dataset and comparison. FORM: Assigned fourth grounded direction, Archive Index, staged as an accessible fan of version cards that docks the selected earlier/later pair above the comparison chart and table; seed key 3b95b18c. -->";

export default function Home() {
  return (
    <SiteFrame>
      <template dangerouslySetInnerHTML={{ __html: directionContract }} />
      <header className="page-intro">
        <div>
          <h1>Overview</h1>
          <p className="lede">
            Find the source, identify the snapshot, and see what changed between saved records.
          </p>
        </div>
        <p className="page-code">
          Source record
          <strong>DOSM / trade_headline</strong>
          <span>Official source · web snapshot unconfigured</span>
        </p>
      </header>
      <OfficialOverview />
    </SiteFrame>
  );
}
