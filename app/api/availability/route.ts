import { NextResponse } from "next/server";

import { availabilityQuerySchema } from "@/lib/validation";
import { getStore } from "@/lib/store";
import { storeErrorResponse, zodErrorResponse } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawDuration = searchParams.get("duration");
  const parsed = availabilityQuerySchema.safeParse({
    date: searchParams.get("date") ?? "",
    duration: rawDuration === null || rawDuration === "" ? undefined : rawDuration,
  });
  if (!parsed.success) return zodErrorResponse(parsed.error);

  try {
    const availability = await getStore().getAvailability(
      parsed.data.date,
      parsed.data.duration ?? 45,
    );
    return NextResponse.json(availability);
  } catch (error) {
    return storeErrorResponse(error);
  }
}
