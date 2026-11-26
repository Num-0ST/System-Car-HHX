// Small server-safe UI helpers
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({ title, actions, back }: { title: ReactNode; actions?: ReactNode; back?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        {back && (
          <Link href={back} className="btn px-2 py-1" aria-label="back">
            ←
          </Link>
        )}
        <h1 className="h1">{title}</h1>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
  required,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="label">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

const TONES = {
  gray: "bg-slate-100 text-slate-700",
  green: "bg-green-100 text-green-800",
  yellow: "bg-amber-100 text-amber-800",
  red: "bg-red-100 text-red-700",
  blue: "bg-blue-100 text-blue-800",
} as const;

export function Badge({ tone = "gray", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`badge ${TONES[tone]}`}>{children}</span>;
}

export function Stat({ label, value, tone, href }: { label: ReactNode; value: ReactNode; tone?: "red" | "blue" | "green"; href?: string }) {
  const color = tone === "red" ? "text-red-600" : tone === "green" ? "text-green-700" : tone === "blue" ? "text-blue-700" : "text-slate-800";
  const body = (
    <div className="card h-full">
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
  return href ? (
    <Link href={href} className="block hover:opacity-90">
      {body}
    </Link>
  ) : (
    body
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="py-8 text-center text-slate-400">{children}</div>;
}

export function Photo({ path, alt = "", className = "h-20 w-20" }: { path: string | null | undefined; alt?: string; className?: string }) {
  if (!path) return null;
  const src = `/files/${path}`;
  if (path.endsWith(".pdf"))
    return (
      <a href={src} target="_blank" className="link">
        PDF
      </a>
    );
  return (
    <a href={src} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className={`${className} rounded-lg border object-cover`} loading="lazy" />
    </a>
  );
}

export function Section({ title, children, actions }: { title: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}
