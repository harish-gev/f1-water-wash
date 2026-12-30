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
import { trackSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = checkAndRecord(`track:${getClientIp(request)}`, 30, 60_000);
  if (!limit.allowed) {
    return errorResponse(
      "RATE_LIMITED",
      "Too many lookups. Please wait a minute and try again.",
      429,
    );
  }

  const body = await readJsonBody(request);
  if (body === null) {
    return errorResponse("BAD_REQUEST", "Invalid request body.", 400);
  }
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const results = await getStore().trackBookings(parsed.data.query);
    return NextResponse.json({ results });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
