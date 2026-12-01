"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/", label: "Overview" },
  { href: "/datasets/trade_headline", label: "Dataset" },
  { href: "/compare", label: "Compare" },
  { href: "/impact", label: "Impact" },
  { href: "/citation", label: "Citation" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <Link aria-label="DataJejak overview" className="brand" href="/">
        <span>DataJejak</span>
        <span className="brand-note">source · snapshot · change</span>
      </Link>
      <nav aria-label="Primary navigation" className="primary-nav">
        {links.map((link) => (
          <Link
            aria-current={pathname === link.href ? "page" : undefined}
            className="nav-link"
            href={link.href}
            key={link.href}
          >
            {link.label}
          </Link>
        ))}
        <Link
          aria-current={pathname.startsWith("/demo") ? "page" : undefined}
          className="nav-link nav-link-demo"
          href="/demo"
        >
          Synthetic demo
        </Link>
      </nav>
    </header>
  );
}
