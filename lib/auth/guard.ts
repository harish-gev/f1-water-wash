import "server-only";

import { NextResponse } from "next/server";

import { getAdminSession } from "@/lib/auth/session";
import { errorResponse, isSameOrigin } from "@/lib/http";
import type { AdminUser } from "@/lib/types";

/**
 * Guards every /api/admin/* route handler. Returns a NextResponse when the
 * request must be rejected, or null when the caller is an authenticated admin
 * making a same-origin request.
 */
export async function guardAdminRequest(request: Request): Promise<{
  user: AdminUser | null;
  response: NextResponse | null;
}> {
  if (!isSameOrigin(request)) {
    return {
      user: null,
      response: errorResponse("FORBIDDEN", "Cross-origin admin requests are not allowed.", 403),
    };
  }
  const user = await getAdminSession();
  if (!user) {
    return {
      user: null,
      response: errorResponse("UNAUTHORIZED", "Please sign in to continue.", 401),
    };
  }
  return { user, response: null };
}
