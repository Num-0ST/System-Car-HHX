import Link from "next/link";
import { getT } from "@/lib/i18n";

export default async function Forbidden() {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="text-5xl">⛔</div>
      <p className="text-lg">{t("forbidden")}</p>
      <Link href="/" className="btn">{t("navDashboard")}</Link>
    </div>
  );
}
