export const TIMEZONE = "Asia/Kolkata";
export const IST_OFFSET_MINUTES = 330;

/** First wash can start at 7:00 AM IST. */
export const SLOT_START_MINUTES = 7 * 60;
/** Last wash can start at 6:00 PM IST. */
export const LAST_SLOT_MINUTES = 18 * 60;
/** Operator's day ends at 8:00 PM IST (covers wash + travel buffer). */
export const DAY_END_MINUTES = 20 * 60;
export const SLOT_STEP_MINUTES = 60;
/** Travel / setup buffer blocked after every wash. */
export const TRAVEL_BUFFER_MINUTES = 30;
/** Minimum notice before a same-day slot. */
export const BOOKING_LEAD_MINUTES = 60;
/** How many days ahead customers can book (today + 13 days). */
export const BOOKING_WINDOW_DAYS = 14;

export const SLOT_TIMES: string[] = Array.from(
  { length: (LAST_SLOT_MINUTES - SLOT_START_MINUTES) / SLOT_STEP_MINUTES + 1 },
  (_, i) => {
    const minutes = SLOT_START_MINUTES + i * SLOT_STEP_MINUTES;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
      minutes % 60,
    ).padStart(2, "0")}`;
  },
);

/** Half-hour options for the admin block-off form (7:00 AM – 8:00 PM). */
export const BLOCK_TIME_OPTIONS: string[] = Array.from(
  { length: (DAY_END_MINUTES - SLOT_START_MINUTES) / 30 + 1 },
  (_, i) => {
    const minutes = SLOT_START_MINUTES + i * 30;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
      minutes % 60,
    ).padStart(2, "0")}`;
  },
);

export const BUSINESS_TIME_LABEL = "7:00 AM – 8:00 PM";
export const SERVICE_AREA_LABEL = "Velachery, Chennai 600042";
export const COOKIE_NAME = "f1_admin_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8;
