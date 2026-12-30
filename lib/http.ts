import "server-only";

import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { StoreError } from "@/lib/store/types";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Same-origin guard for cookie-authenticated admin mutations (CSRF defence).
 * Requests without an Origin header (curl, server-to-server) are allowed.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    return Boolean(host) && originHost === host;
  } catch {
    return false;
  }
}

export function errorResponse(
  code: string,
  message: string,
  status: number,
  fields?: Record<string, string>,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(fields ? { fields } : {}) } },
    { status },
  );
}

export function zodErrorResponse(error: ZodError): NextResponse {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!fields[key]) fields[key] = issue.message;
  }
  return errorResponse("VALIDATION_ERROR", "Please check the highlighted fields.", 422, fields);
}

export function storeErrorResponse(error: unknown): NextResponse {
  if (error instanceof StoreError) {
    switch (error.code) {
      case "SLOT_TAKEN":
      case "SLOT_BLOCKED":
      case "BLOCK_EXISTS":
        return errorResponse(error.code, error.message, 409);
      case "NOT_FOUND":
        return errorResponse(error.code, error.message, 404);
      case "INVALID_PACKAGE":
      case "INVALID_ADDON":
      case "INVALID_VEHICLE":
      case "INVALID_DATE":
      case "INVALID_SLOT":
        return errorResponse(error.code, error.message, 422);
      default:
        console.error("[store] internal error:", error.message);
        return errorResponse("INTERNAL_ERROR", error.message || "Something went wrong.", 500);
    }
  }
  console.error("[api] unexpected error:", error);
  return errorResponse(
    "INTERNAL_ERROR",
    "Something went wrong on our side. Please try again.",
    500,
  );
}

export async function readJsonBody(request: Request): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
