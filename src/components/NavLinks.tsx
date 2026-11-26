"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items }: { items: { href: string; label: string; badge?: number }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  // most specific match wins (e.g. /driver/fuel over /driver)
  const best = items.filter((i) => active(i.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 pb-1 text-sm">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`flex shrink-0 items-center gap-1 rounded-t-lg px-3 py-2 ${best === i.href ? "bg-[#f4f6f9] font-semibold text-blue-700" : "text-white/90 hover:bg-white/10"}`}
        >
          {i.label}
          {!!i.badge && <span className="rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{i.badge}</span>}
        </Link>
      ))}
    </nav>
  );
}
