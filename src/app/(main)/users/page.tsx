import { asc, isNull } from "drizzle-orm";
import Link from "next/link";
import { saveUserAction } from "@/app/actions/users";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { Badge, Field, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { driverOptions } from "@/lib/options";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireUser(["ADMIN"]);
  const { t } = await getT();
  const users = await db.query.users.findMany({ where: isNull(schema.users.deletedAt), with: { driver: true }, orderBy: [asc(schema.users.role), asc(schema.users.username)] });
  const editId = Number((await searchParams).edit) || null;
  const e = users.find((u) => u.id === editId);
  const drivers = await driverOptions();
  return (
    <>
      <PageHeader title={t("navUsers")} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card overflow-x-auto p-0 lg:col-span-2">
          <table className="tbl">
            <thead>
              <tr>
                <th>{t("username")}</th>
                <th>{t("fullName")}</th>
                <th>{t("role")}</th>
                <th>{t("linkedDriver")}</th>
                <th>{t("status")}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? "" : "opacity-50"}>
                  <td className="font-mono">{u.username}</td>
                  <td>{u.fullName}</td>
                  <td><Badge tone={u.role === "ADMIN" ? "red" : u.role === "MANAGER" ? "blue" : "gray"}>{t(`role_${u.role}`)}</Badge></td>
                  <td>{u.driver?.fullName ?? "-"}</td>
                  <td>{u.active ? t("active") : t("inactive")}</td>
                  <td><Link className="link" href={`?edit=${u.id}`}>{t("edit")}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ActionForm key={e?.id ?? "new"} action={saveUserAction.bind(null, e?.id ?? null)} className="card space-y-3">
          <h2 className="h2">{e ? t("edit") : t("addUser")}</h2>
          <Field label={t("username")} required><input name="username" className="input" autoCapitalize="none" defaultValue={e?.username} required /></Field>
          <Field label={t("fullName")} required><input name="fullName" className="input" defaultValue={e?.fullName} required /></Field>
          <Field label={t("role")} required>
            <select name="role" className="input" defaultValue={e?.role ?? "MANAGER"}>
              {schema.roleEnum.enumValues.map((r) => (
                <option key={r} value={r}>{t(`role_${r}`)}</option>
              ))}
            </select>
          </Field>
          <Field label={t("linkedDriver")} hint={t("driverRoleNeedsDriver")}>
            <select name="driverId" className="input" defaultValue={e?.driverId ?? ""}>
              <option value="">{t("none")}</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </Field>
          <Field label={e ? t("newPassword") : t("password")} required={!e}>
            <input name="password" type="password" className="input" autoComplete="new-password" />
          </Field>
          {e && (
            <label className="flex items-center gap-2">
              <input type="checkbox" name="active" defaultChecked={e.active} className="h-5 w-5" /> {t("active")}
            </label>
          )}
          <div className="flex gap-2">
            <SubmitButton label={t("save")} pendingLabel={t("saving")} />
            {e && <Link href="/users" className="btn">{t("cancel")}</Link>}
          </div>
        </ActionForm>
      </div>
    </>
  );
}
