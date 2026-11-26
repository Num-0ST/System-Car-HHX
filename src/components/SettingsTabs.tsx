import Link from "next/link";
import type { TFn } from "@/i18n/dict";

export function SettingsTabs({ t, active }: { t: TFn; active: string }) {
  const tabs = [
    ["/settings", t("generalSettings")],
    ["/settings/vehicle-types", t("vehicleTypes")],
    ["/settings/routes", t("routes")],
    ["/settings/customers", t("customers")],
  ];
  return (
    <div className="mb-4 flex gap-2 overflow-x-auto">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} className={href === active ? "btn-primary" : "btn"}>
          {label}
        </Link>
      ))}
    </div>
  );
}
