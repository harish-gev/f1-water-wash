import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

import { COOKIE_NAME, SESSION_TTL_SECONDS } from "@/lib/constants";
import type { AdminUser } from "@/lib/types";

const globalAuth = globalThis as typeof globalThis & {
  __f1SessionSecret?: Uint8Array;
  __f1SessionSecretWarned?: boolean;
};

function getSessionSecret(): Uint8Array {
  if (globalAuth.__f1SessionSecret) return globalAuth.__f1SessionSecret;
  const raw = process.env.ADMIN_SESSION_SECRET?.trim();
  if (raw && raw.length >= 32) {
    globalAuth.__f1SessionSecret = new TextEncoder().encode(raw);
    return globalAuth.__f1SessionSecret;
  }
  // Fail safe: never fall back to a hardcoded, publicly known secret in prod.
  // A random per-process secret keeps login working for local `next start`
  // previews without env vars (sessions simply reset when the process restarts).
  if (!globalAuth.__f1SessionSecretWarned) {
    console.warn(
      "[auth] ADMIN_SESSION_SECRET is missing or under 32 characters. Using a random per-process secret. Set a strong secret in production.",
    );
    globalAuth.__f1SessionSecretWarned = true;
  }
  globalAuth.__f1SessionSecret = new Uint8Array(crypto.randomBytes(48));
  return globalAuth.__f1SessionSecret;
}

export async function createAdminSessionToken(user: AdminUser): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ email: user.email, name: user.name, role: "admin" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setIssuer("f1-car-wash")
    .setAudience("f1-car-wash-admin")
    .setIssuedAt(now)
    .setExpirationTime(now + SESSION_TTL_SECONDS)
    .sign(getSessionSecret());
}

export async function verifyAdminSessionToken(
  token: string | undefined | null,
): Promise<AdminUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecret(), {
      issuer: "f1-car-wash",
      audience: "f1-car-wash-admin",
      algorithms: ["HS256"],
    });
    if (payload.role !== "admin" || typeof payload.sub !== "string") return null;
    return {
      id: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "Operator",
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  return verifyAdminSessionToken(cookieStore.get(COOKIE_NAME)?.value);
}

export async function setAdminSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
