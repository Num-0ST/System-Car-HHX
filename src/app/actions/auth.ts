"use server";
import bcrypt from "bcryptjs";
import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { isLang } from "@/i18n/dict";
import { writeAudit } from "@/lib/audit";
import { endSession, getCurrentUser, startSession } from "@/lib/auth";
import { handle, str, type ActionState, FormError } from "@/lib/form";
import { LANG_COOKIE } from "@/lib/i18n";

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  let role = "";
  const res = await handle(async () => {
    const username = (str(fd, "username") ?? "").toLowerCase();
    const password = String(fd.get("password") ?? "");
    const u = await db.query.users.findFirst({
      where: and(eq(schema.users.username, username), eq(schema.users.active, true), isNull(schema.users.deletedAt)),
    });
    if (!u || !(await bcrypt.compare(password, u.passwordHash))) throw new FormError("loginFailed");
    await startSession(u);
    role = u.role;
    await writeAudit(db, { userId: u.id, action: "LOGIN", entity: "user", entityId: u.id });
  });
  if (res?.error) return res;
  redirect(role === "DRIVER" ? "/driver" : "/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

export async function setLangAction(fd: FormData) {
  const lang = fd.get("lang");
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const u = await getCurrentUser();
  if (u) await db.update(schema.users).set({ lang }).where(eq(schema.users.id, u.id));
}
