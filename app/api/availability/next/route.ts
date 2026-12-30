import { NextResponse } from "next/server";

import { isISODate } from "@/lib/dates";
import { storeErrorResponse, zodErrorResponse } from "@/lib/http";
import { getStore } from "@/lib/store";
import { nextSlotQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawDuration = searchParams.get("duration");
  const rawFrom = searchParams.get("from");
  const parsed = nextSlotQuerySchema.safeParse({
    duration: rawDuration === null || rawDuration === "" ? undefined : rawDuration,
    from: rawFrom && isISODate(rawFrom) ? rawFrom : undefined,
  });
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const slot = await getStore().findNextAvailable(
      parsed.data.duration ?? 45,
      parsed.data.from,
    );
    return NextResponse.json({ slot });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
