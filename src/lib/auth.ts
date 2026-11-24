import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession } from "./jwt";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  role: "ADMIN" | "EDITOR";
};

/** Minimum length for new passwords (existing passwords keep working until they are changed). */
export const MIN_PASSWORD_LENGTH = 12;

export async function createSession(user: { id: number; role: string; sessionVersion: number }) {
  const token = await signSession({ uid: user.id, role: user.role === "ADMIN" ? "ADMIN" : "EDITOR", sv: user.sessionVersion });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

/** Logs the user out everywhere: the cookie is removed and every older session token stops working. */
export async function destroySession(userId?: number) {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  if (userId) await revokeSessions(userId);
}

/** Ends all of a user's sessions (after logout, password change, role change or disabling). */
export async function revokeSessions(userId: number) {
  await prisma.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } }).catch(() => {});
}

/** Returns the logged-in user (re-checked against the database), or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.uid } });
  if (!user || !user.active || user.sessionVersion !== session.sv) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role === "ADMIN" ? "ADMIN" : "EDITOR",
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/admin?denied=1");
  return user;
}
