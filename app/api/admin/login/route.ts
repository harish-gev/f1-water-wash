import { NextResponse } from "next/server";

import {
  createAdminSessionToken,
  setAdminSessionCookie,
} from "@/lib/auth/session";
import {
  errorResponse,
  getClientIp,
  readJsonBody,
  zodErrorResponse,
} from "@/lib/http";
import {
  isRateLimited,
  recordRateLimitHit,
  resetRateLimit,
} from "@/lib/rate-limit";
import { getStore } from "@/lib/store";
import { adminLoginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const WINDOW_MS = 15 * 60_000;

export async function POST(request: Request) {
  const body = await readJsonBody(request);
  if (body === null) {
    return errorResponse("BAD_REQUEST", "Invalid request body.", 400);
  }
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  const ip = getClientIp(request);
  const ipKey = `login-ip:${ip}`;
  const accountKey = `login-account:${ip}:${parsed.data.email}`;
  if (isRateLimited(ipKey, 25, WINDOW_MS) || isRateLimited(accountKey, 5, WINDOW_MS)) {
    return errorResponse(
      "RATE_LIMITED",
      "Too many sign-in attempts. Please wait 15 minutes before trying again.",
      429,
    );
  }

  try {
    const store = getStore();
    await store.ensureAdminAccount();
    const user = await store.authenticateAdmin(parsed.data.email, parsed.data.password);
    if (!user) {
      recordRateLimitHit(ipKey, WINDOW_MS);
      recordRateLimitHit(accountKey, WINDOW_MS);
      return errorResponse("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }
    resetRateLimit(accountKey);
    const token = await createAdminSessionToken(user);
    await setAdminSessionCookie(token);
    return NextResponse.json({ user: { name: user.name, email: user.email } });
  } catch (error) {
    console.error("[admin-login]", error);
    return errorResponse(
      "INTERNAL_ERROR",
      "Sign-in is unavailable right now. Check the server configuration and try again.",
      500,
    );
  }
}
