import { NextResponse } from "next/server";
import { z } from "zod";

import { guardAdminRequest } from "@/lib/auth/guard";
import {
  errorResponse,
  readJsonBody,
  storeErrorResponse,
  zodErrorResponse,
} from "@/lib/http";
import { getStore } from "@/lib/store";
import { statusUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardAdminRequest(request);
  if (guard.response) return guard.response;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return errorResponse("NOT_FOUND", "Booking not found.", 404);
  }
  const body = await readJsonBody(request);
  if (body === null) return errorResponse("BAD_REQUEST", "Invalid request body.", 400);

  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    await getStore().updateBookingStatus(id, parsed.data.status);
    return NextResponse.json({ ok: true, status: parsed.data.status });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
