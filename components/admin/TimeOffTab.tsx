"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Ban,
  Calendar,
  Clock,
  Info,
  Plus,
  Spinner,
  Trash,
} from "@/components/ui/Icons";
import type { Notify } from "@/components/admin/types";
import { BLOCK_TIME_OPTIONS } from "@/lib/constants";
import {
  formatDateLong,
  formatDateMedium,
  formatRelativeDate,
  formatSlotLabel,
  isISODate,
} from "@/lib/dates";
import type { AdminDashboardData, BlockRecord } from "@/lib/types";
import { minutesFromTime } from "@/lib/validation-helpers";

interface TimeOffTabProps {
  data: AdminDashboardData;
  notify: Notify;
}

function blockTimeLabel(block: BlockRecord): string {
  if (block.allDay) return "All day · 7:00 AM – 8:00 PM";
  if (block.startTime && block.endTime) {
    return `${formatSlotLabel(block.startTime)} – ${formatSlotLabel(block.endTime)}`;
  }
  return "Custom hours";
}

export function TimeOffTab({ data, notify }: TimeOffTabProps) {
  const router = useRouter();
  const today = data.today;
  const initialDate = data.date >= today ? data.date : today;

  const [date, setDate] = useState(initialDate);
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, BlockRecord[]>();
    const sorted = data.blocks
      .slice()
      .sort((a, b) => {
        const dateCmp = a.blockedDate.localeCompare(b.blockedDate);
        if (dateCmp !== 0) return dateCmp;
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
        return (a.startTime ?? "").localeCompare(b.startTime ?? "");
      });
    for (const block of sorted) {
      const list = map.get(block.blockedDate) ?? [];
      list.push(block);
      map.set(block.blockedDate, list);
    }
    return Array.from(map.entries());
  }, [data.blocks]);

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError("");
    setFieldError("");

    if (!isISODate(date) || date < today) {
      setFieldError("Choose today or an upcoming date.");
      return;
    }
    if (!allDay) {
      if (minutesFromTime(endTime) <= minutesFromTime(startTime)) {
        setFieldError("End time must be after the start time.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        date,
        allDay,
        startTime: allDay ? null : startTime,
        endTime: allDay ? null : endTime,
      };
      const trimmedReason = reason.trim();
      if (trimmedReason) payload.reason = trimmedReason;

      const res = await fetch("/api/admin/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; fields?: Record<string, string> };
      };
      if (res.status === 401) {
        notify("Session expired. Please sign in again.", "error");
        router.replace("/admin-login");
        router.refresh();
        return;
      }
      if (!res.ok) {
        const firstField = body.error?.fields ? Object.values(body.error.fields)[0] : "";
        setFormError(firstField || body.error?.message || "Couldn't block that time.");
        return;
      }
      notify(
        allDay
          ? `${formatDateMedium(date)} is blocked off.`
          : `${formatDateMedium(date)} is blocked from ${formatSlotLabel(startTime)} to ${formatSlotLabel(endTime)}.`,
      );
      setReason("");
      router.refresh();
    } catch {
      setFormError("Network error. The block wasn't saved.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(block: BlockRecord) {
    if (deletingId) return;
    const label = `${formatDateMedium(block.blockedDate)} · ${blockTimeLabel(block)}`;
    if (!window.confirm(`Remove this block?\n\n${label}`)) return;
    setDeletingId(block.id);
    try {
      const res = await fetch(`/api/admin/blocks/${block.id}`, { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (res.status === 401) {
        notify("Session expired. Please sign in again.", "error");
        router.replace("/admin-login");
        router.refresh();
        return;
      }
      if (!res.ok) {
        notify(body.error?.message ?? "Couldn't remove the block.", "error");
        return;
      }
      notify(`Block removed for ${formatDateMedium(block.blockedDate)}.`);
      router.refresh();
    } catch {
      notify("Network error. The block couldn't be removed.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
      {/* Create block */}
      <section className="lg:col-span-5">
        <div className="overflow-hidden border border-line bg-white">
          <div className="h-1 bg-f1" aria-hidden="true" />
          <div className="p-5 sm:p-6">
            <p className="eyebrow text-f1">Block time off</p>
            <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em]">
              Close the calendar.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              Block a full day or a few hours. New bookings can&apos;t use blocked time —
              the travel buffer around a block is respected automatically.
            </p>

            <form onSubmit={handleCreate} noValidate className="mt-6 space-y-4">
              <div>
                <label htmlFor="block-date" className="field-label">
                  Date
                </label>
                <input
                  id="block-date"
                  type="date"
                  value={date}
                  min={today}
                  onChange={(event) => {
                    setDate(event.target.value);
                    setFieldError("");
                    setFormError("");
                  }}
                  className="field"
                  aria-invalid={Boolean(fieldError)}
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={allDay}
                onClick={() => {
                  setAllDay((value) => !value);
                  setFieldError("");
                  setFormError("");
                }}
                className={`flex w-full items-center justify-between gap-4 border p-4 text-left transition-all ${
                  allDay ? "border-ink bg-white" : "border-line bg-smoke"
                }`}
              >
                <span className="flex items-start gap-3">
                  <span
                    className={`grid h-10 w-10 shrink-0 place-items-center ${
                      allDay ? "bg-f1 text-white" : "bg-white text-ink/60"
                    }`}
                  >
                    <Ban size={19} />
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold">Block the full day</span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-muted">
                      {allDay
                        ? "No washes will be bookable on this date."
                        : "Only the hours you choose will be blocked."}
                    </span>
                  </span>
                </span>
                <span
                  className={`relative mt-1 h-6 w-11 shrink-0 border transition-colors ${
                    allDay ? "border-f1 bg-f1" : "border-line bg-white"
                  }`}
                  aria-hidden="true"
                >
                  <span
                    className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 bg-white shadow-sm transition-all ${
                      allDay ? "left-[22px]" : "left-1 bg-ink/25"
                    }`}
                  />
                </span>
              </button>

              {!allDay && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="block-start" className="field-label">
                      From
                    </label>
                    <select
                      id="block-start"
                      value={startTime}
                      onChange={(event) => {
                        setStartTime(event.target.value);
                        setFieldError("");
                      }}
                      className="field"
                    >
                      {BLOCK_TIME_OPTIONS.filter((time) => time !== "20:00").map((time) => (
                        <option key={time} value={time}>
                          {formatSlotLabel(time)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="block-end" className="field-label">
                      To
                    </label>
                    <select
                      id="block-end"
                      value={endTime}
                      onChange={(event) => {
                        setEndTime(event.target.value);
                        setFieldError("");
                      }}
                      className="field"
                    >
                      {BLOCK_TIME_OPTIONS.filter((time) => time !== "07:00").map((time) => (
                        <option key={time} value={time}>
                          {formatSlotLabel(time)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="block-reason" className="field-label">
                  Reason <span className="font-normal normal-case tracking-normal text-muted">(optional, internal)</span>
                </label>
                <input
                  id="block-reason"
                  type="text"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="e.g. Personal errand, equipment service"
                  maxLength={120}
                  className="field"
                />
              </div>

              {(fieldError || formError) && (
                <div
                  role="alert"
                  className="border border-f1/30 bg-[#FFF5F5] px-4 py-3 text-[13px] font-medium text-ink"
                >
                  {fieldError || formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary btn-block"
              >
                {submitting ? (
                  <>
                    <Spinner size={16} />
                    Blocking…
                  </>
                ) : (
                  <>
                    <Plus size={17} />
                    {allDay ? "Block full day" : "Block hours"}
                  </>
                )}
              </button>
            </form>

            <p className="mt-4 flex items-start gap-2.5 border-t border-line pt-4 text-[12px] leading-relaxed text-muted">
              <Info size={15} className="mt-0.5 shrink-0 text-f1" />
              Blocking stops new bookings only. Existing bookings on that date remain on
              the schedule until you cancel or reschedule them.
            </p>
          </div>
        </div>
      </section>

      {/* Existing blocks */}
      <section className="lg:col-span-7">
        <div className="border border-line bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow text-f1">Time off</p>
              <h2 className="mt-3 font-display text-[2rem] font-extrabold uppercase leading-none tracking-[0.01em]">
                Blocked dates &amp; hours
              </h2>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
              {data.blocks.length} active block{data.blocks.length === 1 ? "" : "s"}
            </p>
          </div>

          {grouped.length === 0 ? (
            <div className="mt-6 border border-dashed border-line bg-smoke p-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center bg-white text-ink">
                <Calendar size={22} />
              </span>
              <p className="mt-4 font-display text-[1.6rem] font-extrabold uppercase leading-none tracking-[0.015em]">
                Nothing blocked yet
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
                Your calendar is wide open. Use the form to close a day or a few hours
                when you need a break.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {grouped.map(([blockedDate, blocks]) => (
                <div key={blockedDate}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-ink pb-2">
                    <h3 className="font-display text-[1.35rem] font-extrabold uppercase leading-none tracking-[0.02em]">
                      {formatDateMedium(blockedDate)}
                    </h3>
                    <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
                      {blockedDate < today
                        ? "Past date"
                        : blockedDate === today
                          ? "Today"
                          : formatRelativeDate(blockedDate, today)}
                    </span>
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {blocks.map((block) => (
                      <li
                        key={block.id}
                        className="flex items-center justify-between gap-3 border border-line bg-smoke p-3.5"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center ${
                              block.allDay ? "bg-f1 text-white" : "bg-ink text-white"
                            }`}
                          >
                            {block.allDay ? <Ban size={18} /> : <Clock size={18} />}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold leading-snug text-ink">
                              {blockTimeLabel(block)}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-muted">
                              {block.reason || "No reason noted"}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDelete(block)}
                          disabled={deletingId !== null}
                          aria-label={`Remove block on ${formatDateLong(blockedDate)}`}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 border border-line bg-white px-2.5 text-[12px] font-semibold text-ink transition-colors hover:border-f1 hover:text-f1 disabled:opacity-45"
                        >
                          {deletingId === block.id ? (
                            <Spinner size={14} />
                          ) : (
                            <Trash size={15} />
                          )}
                          <span className="hidden sm:inline">Remove</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
