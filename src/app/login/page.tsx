import { redirect } from "next/navigation";
import { loginAction, setLangAction } from "@/app/actions/auth";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { LangSwitcher } from "@/components/LangSwitcher";
import { getCurrentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const u = await getCurrentUser();
  if (u) redirect(u.role === "DRIVER" ? "/driver" : "/");
  const { t, lang } = await getT();
  const s = await getSettings();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-blue-700 to-blue-900 p-4">
      <div className="mb-4">
        <LangSwitcher lang={lang} action={setLangAction} />
      </div>
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-6 text-center">
          <div className="text-5xl">🚚</div>
          <h1 className="mt-2 text-xl font-bold text-slate-800">{t("appName")}</h1>
          {s.companyName && <div className="text-sm text-slate-500">{s.companyName}</div>}
        </div>
        <ActionForm action={loginAction} className="space-y-4">
          <label className="block">
            <span className="label">{t("username")}</span>
            <input name="username" className="input" autoComplete="username" autoCapitalize="none" required />
          </label>
          <label className="block">
            <span className="label">{t("password")}</span>
            <input name="password" type="password" className="input" autoComplete="current-password" required />
          </label>
          <SubmitButton label={t("login")} pendingLabel="..." className="btn-primary w-full py-3 text-base" />
        </ActionForm>
      </div>
    </div>
  );
}
