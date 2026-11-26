// JWT session (works in middleware/edge and in server code)
import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "fleet_session";
export type SessionData = { uid: number; role: string; name: string };

const key = () => new TextEncoder().encode(process.env.JWT_SECRET || "change-me-please-change-me-please");

export async function signSession(data: SessionData) {
  return new SignJWT(data).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(key());
}

export async function verifySession(token: string | undefined): Promise<SessionData | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return { uid: Number(payload.uid), role: String(payload.role), name: String(payload.name) };
  } catch {
    return null;
  }
}
