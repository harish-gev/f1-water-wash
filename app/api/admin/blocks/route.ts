import { NextResponse } from "next/server";

import { guardAdminRequest } from "@/lib/auth/guard";
import {
  errorResponse,
  readJsonBody,
  storeErrorResponse,
  zodErrorResponse,
} from "@/lib/http";
import { getStore } from "@/lib/store";
import { blockSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const guard = await guardAdminRequest(request);
  if (guard.response) return guard.response;

  const body = await readJsonBody(request);
  if (body === null) return errorResponse("BAD_REQUEST", "Invalid request body.", 400);

  const parsed = blockSchema.safeParse(body);
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    await getStore().createBlock(parsed.data);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
