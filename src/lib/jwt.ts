// Session token helpers. Kept free of Node-only imports so middleware (edge runtime) can use them.
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "beprc_session";
export const SESSION_HOURS = 8;

export type SessionPayload = { uid: number; role: "ADMIN" | "EDITOR" };

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.uid !== "number") return null;
    const role = payload.role === "ADMIN" ? "ADMIN" : "EDITOR";
    return { uid: payload.uid, role };
  } catch {
    return null;
  }
}
