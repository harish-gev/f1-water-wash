import { NextResponse } from "next/server";

import {
  errorResponse,
  getClientIp,
  readJsonBody,
  storeErrorResponse,
  zodErrorResponse,
} from "@/lib/http";
import { checkAndRecord } from "@/lib/rate-limit";
import { getStore } from "@/lib/store";
import { createBookingSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = checkAndRecord(`booking:${getClientIp(request)}`, 12, 10 * 60_000);
  if (!limit.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      "Too many booking attempts. Please wait a few minutes and try again.",
      429,
    );
  }

  const body = await readJsonBody(request);
  if (body === null) {
    return errorResponse("BAD_REQUEST", "Invalid request body.", 400);
  }
  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const confirmation = await getStore().createBooking(parsed.data);
    return NextResponse.json({ booking: confirmation }, { status: 201 });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
