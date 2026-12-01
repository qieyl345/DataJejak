import type { ReactNode } from "react";
import { DemoNavigation } from "@/components/DemoNavigation";
import { SiteHeader } from "@/components/SiteHeader";

export function SiteFrame({
  children,
  demo = false,
}: {
  children: ReactNode;
  demo?: boolean;
}) {
  return (
    <div className="site-frame">
      <a className="sr-only focus:not-sr-only" href="#main-content">
        Skip to content
      </a>
      <SiteHeader />
      {demo ? (
        <div className="demo-banner" role="note">
          <span className="mode-stamp">SYNTHETIC DEMO</span>
          <p>Every name, date, snapshot, and value in this mode is fictional.</p>
        </div>
      ) : null}
      {demo ? <DemoNavigation /> : null}
      <main className="page-content" id="main-content">
        {children}
      </main>
      <footer className="site-footer">
        <span>DataJejak · Read-only dataset snapshot index</span>
        <span>Observed changes do not explain why a source changed.</span>
      </footer>
    </div>
  );
}
