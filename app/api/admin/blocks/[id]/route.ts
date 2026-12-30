import { NextResponse } from "next/server";
import { z } from "zod";

import { guardAdminRequest } from "@/lib/auth/guard";
import { errorResponse, storeErrorResponse } from "@/lib/http";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardAdminRequest(request);
  if (guard.response) return guard.response;

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return errorResponse("NOT_FOUND", "Block not found.", 404);
  }
  try {
    await getStore().deleteBlock(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
