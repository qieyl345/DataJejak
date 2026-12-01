"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/demo", label: "Snapshot archive" },
  { href: "/demo/impact", label: "Impact" },
  { href: "/demo/citation", label: "Citation" },
];

export function DemoNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Synthetic demo pages" className="demo-navigation">
      {links.map((link) => (
        <Link
          aria-current={pathname === link.href ? "page" : undefined}
          className="demo-navigation-link"
          href={link.href}
          key={link.href}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
