import { NextResponse } from "next/server";

import { guardAdminRequest } from "@/lib/auth/guard";
import {
  errorResponse,
  readJsonBody,
  storeErrorResponse,
  zodErrorResponse,
} from "@/lib/http";
import { getStore } from "@/lib/store";
import { pricingUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  const guard = await guardAdminRequest(request);
  if (guard.response) return guard.response;

  const body = await readJsonBody(request);
  if (body === null) return errorResponse("BAD_REQUEST", "Invalid request body.", 400);

  const parsed = pricingUpdateSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const catalog = await getStore().updatePricing(parsed.data);
    return NextResponse.json({ catalog });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
