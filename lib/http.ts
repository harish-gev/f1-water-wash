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
  // Browsers label same-origin fetches explicitly. This also works behind
  // preview proxies that rewrite the Host header.
  if (request.headers.get("sec-fetch-site") === "same-origin") return true;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const candidates = new Set<string>();
    for (const header of ["x-forwarded-host", "host"]) {
      const value = request.headers.get(header);
      if (!value) continue;
      for (const part of value.split(",")) {
        const host = part.trim().toLowerCase();
        if (host) candidates.add(host.split(":")[0]);
      }
    }
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (siteUrl) {
      try {
        candidates.add(new URL(siteUrl).hostname.toLowerCase());
      } catch {
        // ignore a malformed site URL
      }
    }
    return candidates.has(originUrl.hostname.toLowerCase());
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

/**
 * Next/Turbopack can load this module and the store in separate server chunks,
 * so `instanceof` alone is not reliable. Fall back to a shape check on the
 * class name and error code.
 */
function isStoreError(error: unknown): error is StoreError {
  if (error instanceof StoreError) return true;
  return (
    typeof error === "object" &&
    error !== null &&
    ((error as { constructor?: { name?: unknown } }).constructor?.name === "StoreError" ||
      (error as { name?: unknown }).name === "StoreError") &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

export function storeErrorResponse(error: unknown): NextResponse {
  if (isStoreError(error)) {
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
