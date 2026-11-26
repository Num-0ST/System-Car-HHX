import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { Role } from "@/db/schema";
import { SESSION_COOKIE, signSession, verifySession } from "./session";

export type CurrentUser = {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  lang: string;
  driverId: number | null;
};

export const MANAGERS: Role[] = ["ADMIN", "MANAGER"];
export const STAFF: Role[] = ["ADMIN", "MANAGER", "MECHANIC", "ACCOUNTANT"];

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const s = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!s) return null;
  const u = await db.query.users.findFirst({
    where: and(eq(schema.users.id, s.uid), eq(schema.users.active, true), isNull(schema.users.deletedAt)),
  });
  if (!u) return null;
  return { id: u.id, username: u.username, fullName: u.fullName, role: u.role, lang: u.lang, driverId: u.driverId };
}

/** Use at the top of every page / action. Redirects to /login or /forbidden. */
export async function requireUser(roles?: Role[]): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.role)) redirect("/forbidden");
  return u;
}

export const can = (u: CurrentUser, roles: Role[]) => roles.includes(u.role);

export async function startSession(u: { id: number; role: string; fullName: string }) {
  const token = await signSession({ uid: u.id, role: u.role, name: u.fullName });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
