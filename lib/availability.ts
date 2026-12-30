import {
  BOOKING_LEAD_MINUTES,
  BOOKING_WINDOW_DAYS,
  DAY_END_MINUTES,
  SLOT_TIMES,
  TRAVEL_BUFFER_MINUTES,
} from "@/lib/constants";
import {
  addDaysISO,
  formatRelativeDate,
  formatSlotLabel,
  getISTNow,
  latestBookableDate,
  slotTimeToMinutes,
} from "@/lib/dates";
import type {
  AvailabilityResponse,
  BlockRecord,
  NextAvailableSlot,
  SlotAvailability,
  SlotUnavailableReason,
} from "@/lib/types";

export interface BusySlot {
  slotTime: string;
  durationMinutes: number;
}

export interface BlockWindow {
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
}

export interface AvailabilityInput {
  date: string;
  durationMinutes: number;
  busy: BusySlot[];
  blocks: BlockWindow[];
  now?: Date;
}

function overlaps(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

/**
 * Slot availability is intentionally computed on the server (and mirrored in
 * the local fallback). Every wash blocks its own duration + 30-minute travel
 * buffer; candidate slots need the same protected window.
 */
export function computeAvailability(input: AvailabilityInput): AvailabilityResponse {
  const now = input.now ?? new Date();
  const { date, durationMinutes } = input;
  const { dateISO: today, minutes: nowMinutes } = getISTNow(now);

  const blocks: BlockWindow[] = input.blocks.map((b) => ({
    allDay: b.allDay,
    startTime: b.startTime,
    endTime: b.endTime,
  }));
  const dayBlocked = blocks.some((b) => b.allDay);
  const busy = input.busy.map((b) => ({
    start: slotTimeToMinutes(b.slotTime),
    end: slotTimeToMinutes(b.slotTime) + b.durationMinutes + TRAVEL_BUFFER_MINUTES,
  }));
  const blockedRanges = blocks
    .filter((b) => !b.allDay && b.startTime && b.endTime)
    .map((b) => ({
      start: slotTimeToMinutes(b.startTime as string),
      end: slotTimeToMinutes(b.endTime as string),
    }));

  const isPastDate = date < today;
  const isBeyondWindow = date > latestBookableDate(today);

  const slots: SlotAvailability[] = SLOT_TIMES.map((time) => {
    const label = formatSlotLabel(time);
    const start = slotTimeToMinutes(time);
    const end = start + durationMinutes + TRAVEL_BUFFER_MINUTES;

    const unavailable = (reason: SlotUnavailableReason): SlotAvailability => ({
      time,
      label,
      available: false,
      reason,
    });

    if (isPastDate || isBeyondWindow) return unavailable("past");
    if (date === today && start < nowMinutes + BOOKING_LEAD_MINUTES) {
      return unavailable("past");
    }
    if (end > DAY_END_MINUTES) return unavailable("closing");
    if (dayBlocked) return unavailable("blocked");
    if (blockedRanges.some((b) => overlaps(start, end, b.start, b.end))) {
      return unavailable("blocked");
    }
    const clash = busy.find((b) => overlaps(start, end, b.start, b.end));
    if (clash) {
      return unavailable(clash.start === start ? "booked" : "buffer");
    }
    return { time, label, available: true };
  });

  return {
    date,
    durationMinutes,
    dayBlocked,
    slots,
  };
}

/**
 * Finds the earliest available slot across the booking window for a given
 * wash duration. Used by the homepage indicator and the booking flow.
 */
export function findFirstAvailable(input: {
  todayISO: string;
  fromDate?: string;
  durationMinutes: number;
  getDay: (date: string) => { busy: BusySlot[]; blocks: BlockWindow[] } | Promise<{ busy: BusySlot[]; blocks: BlockWindow[] }>;
  now?: Date;
}): Promise<NextAvailableSlot | null> {
  return (async () => {
    const now = input.now ?? new Date();
    const startDate =
      input.fromDate && input.fromDate > input.todayISO
        ? input.fromDate
        : input.todayISO;
    for (let i = 0; i < BOOKING_WINDOW_DAYS; i++) {
      const date = addDaysISO(startDate, i);
      if (date > latestBookableDate(input.todayISO)) break;
      const day = await input.getDay(date);
      const availability = computeAvailability({
        date,
        durationMinutes: input.durationMinutes,
        busy: day.busy,
        blocks: day.blocks,
        now,
      });
      const first = availability.slots.find((s) => s.available);
      if (first) {
        return {
          date,
          slotTime: first.time,
          slotLabel: first.label,
          dateLabel: formatRelativeDate(date, input.todayISO),
          isToday: date === input.todayISO,
          durationMinutes: input.durationMinutes,
        };
      }
    }
    return null;
  })();
}

export function toBlockWindow(block: BlockRecord): BlockWindow {
  return {
    allDay: block.allDay,
    startTime: block.startTime,
    endTime: block.endTime,
  };
}
