import { count, isNull } from "drizzle-orm";
import Link from "next/link";
import { logoutAction, setLangAction } from "@/app/actions/auth";
import { LangSwitcher } from "@/components/LangSwitcher";
import { NavLinks } from "@/components/NavLinks";
import { db, schema } from "@/db";
import { MANAGERS, requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const { t, lang } = await getT();
  const isManager = MANAGERS.includes(user.role);

  let alerts = 0;
  if (isManager) {
    const [r] = await db.select({ n: count() }).from(schema.notifications).where(isNull(schema.notifications.resolvedAt));
    alerts = r?.n ?? 0;
  }

  const items =
    user.role === "DRIVER"
      ? [
          { href: "/driver", label: t("navMyTruck") },
          { href: "/driver/fuel", label: t("navFuel") },
        ]
      : [
          { href: "/", label: t("navDashboard") },
          { href: "/vehicles", label: t("navVehicles") },
          { href: "/drivers", label: t("navDrivers") },
          { href: "/trips", label: t("navTrips") },
          { href: "/fuel", label: t("navFuel") },
          ...(isManager ? [{ href: "/alerts", label: t("navAlerts"), badge: alerts }] : []),
          ...(isManager ? [{ href: "/settings", label: t("navSettings") }] : []),
          ...(user.role === "ADMIN" ? [{ href: "/users", label: t("navUsers") }] : []),
          ...(isManager ? [{ href: "/audit", label: t("navAudit") }] : []),
        ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 bg-blue-700 text-white shadow">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2">
          <Link href={user.role === "DRIVER" ? "/driver" : "/"} className="flex items-center gap-2 font-bold">
            <span className="text-2xl">🚚</span>
            <span className="hidden sm:inline">{t("appName")}</span>
          </Link>
          <div className="flex items-center gap-3">
            <LangSwitcher lang={lang} action={setLangAction} />
            <div className="hidden text-right text-xs leading-tight md:block">
              <div className="font-semibold">{user.fullName}</div>
              <div className="opacity-80">{t(`role_${user.role}`)}</div>
            </div>
            <form action={logoutAction}>
              <button className="rounded-lg border border-white/30 px-2 py-1 text-xs hover:bg-white/10">{t("logout")}</button>
            </form>
          </div>
        </div>
        <NavLinks items={items} />
      </header>
      <main className="mx-auto max-w-7xl p-4">{children}</main>
    </div>
  );
}
