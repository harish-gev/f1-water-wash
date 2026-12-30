"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { AlertCircle, Calendar, Spinner, Trash } from "@/components/ui/Icons";
import { BLOCK_TIME_OPTIONS } from "@/lib/constants";
import { formatDateMedium, formatSlotLabel } from "@/lib/dates";
import type { BlockRecord } from "@/lib/types";

interface AdminBlocksPanelProps {
  blocks: BlockRecord[];
  selectedDate: string;
  today: string;
}

export function AdminBlocksPanel({ blocks, selectedDate, today }: AdminBlocksPanelProps) {
  const router = useRouter();
  const [date, setDate] = useState(selectedDate >= today ? selectedDate : today);
  const [allDay, setAllDay] = useState(true);
  const [startTime, setStartTime] = useState("07:00");
  const [endTime, setEndTime] = useState("20:00");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedDate >= today) setDate(selectedDate);
  }, [selectedDate, today]);

  async function addBlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    setNotice(null);
    if (!date) {
      setError("Choose a date to block.");
      return;
    }
    if (date < today) {
      setError("You can only block today or an upcoming date.");
      return;
    }
    if (!allDay && endTime <= startTime) {
      setError("End time must be after the start time.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          allDay,
          startTime: allDay ? null : startTime,
          endTime: allDay ? null : endTime,
          reason: reason.trim(),
        }),
      });
      if (res.status === 401) {
        router.replace("/admin-login");
        return;
      }
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error?.message ?? "Could not save the block. Please try again.");
        return;
      }
      setNotice(
        allDay
          ? `Blocked all day on ${formatDateMedium(date)}.`
          : `Blocked ${formatSlotLabel(startTime)} – ${formatSlotLabel(endTime)} on ${formatDateMedium(date)}.`,
      );
      setReason("");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function deleteBlock(id: string) {
    if (deletingId) return;
    setDeletingId(id);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/admin/blocks/${id}`, { method: "DELETE" });
      if (res.status === 401) {
        router.replace("/admin-login");
        return;
      }
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        setDeleteError(payload?.error?.message ?? "Could not open up that time. Try again.");
        return;
      }
      router.refresh();
    } catch {
      setDeleteError("Network problem. Check your connection and try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="border border-line bg-white">
      <div className="h-1 bg-f1" aria-hidden="true" />
      <div className="p-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center bg-ink text-white">
            <Calendar size={18} />
          </span>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted">
              Time off
            </p>
            <h2 className="font-display text-[1.7rem] font-extrabold uppercase leading-none tracking-[0.015em]">
              Block days / hours
            </h2>
          </div>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-muted">
          Block a full day for rain or personal off-hours, or block a single time range.
          Customers cannot book a blocked slot.
        </p>

        <form onSubmit={addBlock} noValidate className="mt-4 space-y-3">
          <div>
            <label htmlFor="blockDate" className="field-label">
              Date
            </label>
            <input
              id="blockDate"
              type="date"
              min={today}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="field"
            />
          </div>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Block type">
            <button
              type="button"
              aria-pressed={allDay}
              onClick={() => setAllDay(true)}
              className={`min-h-[42px] border px-3 font-display text-[16px] font-bold uppercase tracking-[0.04em] transition-colors ${
                allDay ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
              }`}
            >
              Full day
            </button>
            <button
              type="button"
              aria-pressed={!allDay}
              onClick={() => setAllDay(false)}
              className={`min-h-[42px] border px-3 font-display text-[16px] font-bold uppercase tracking-[0.04em] transition-colors ${
                !allDay ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
              }`}
            >
              Hours
            </button>
          </div>

          {!allDay && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="blockStart" className="field-label">
                  From
                </label>
                <select
                  id="blockStart"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  className="field"
                >
                  {BLOCK_TIME_OPTIONS.filter((t) => t !== "20:00").map((t) => (
                    <option key={t} value={t}>
                      {formatSlotLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="blockEnd" className="field-label">
                  To
                </label>
                <select
                  id="blockEnd"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  className="field"
                >
                  {BLOCK_TIME_OPTIONS.filter((t) => t !== "07:00").map((t) => (
                    <option key={t} value={t}>
                      {formatSlotLabel(t)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="blockReason" className="field-label">
              Reason <span className="font-normal normal-case tracking-normal text-muted">(optional)</span>
            </label>
            <input
              id="blockReason"
              type="text"
              maxLength={120}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Heavy rain, personal work"
              className="field"
            />
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 text-[13px] font-medium text-f1">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="border border-f1/25 bg-[#FFF5F5] px-3 py-2 text-[13px] font-medium text-ink">
              {notice}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn btn-primary btn-block">
            {submitting ? (
              <>
                <Spinner size={16} />
                Blocking…
              </>
            ) : (
              <>Block this time</>
            )}
          </button>
        </form>

        <div className="mt-6 border-t border-line pt-4">
          <p className="field-label">
            Upcoming blocks {blocks.length > 0 && <span className="text-muted">({blocks.length})</span>}
          </p>
          {deleteError && (
            <p role="alert" className="mb-2 text-[13px] font-medium text-f1">
              {deleteError}
            </p>
          )}
          {blocks.length === 0 ? (
            <p className="text-[13px] leading-relaxed text-muted">
              No blocks yet. All open slots are bookable.
            </p>
          ) : (
            <ul className="divide-y divide-line border border-line">
              {blocks.map((block) => (
                <li key={block.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-snug">
                      {formatDateMedium(block.blockedDate)}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {block.allDay
                        ? "Full day"
                        : `${formatSlotLabel(block.startTime ?? "")} – ${formatSlotLabel(
                            block.endTime ?? "",
                          )}`}
                      {block.reason ? ` · ${block.reason}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteBlock(block.id)}
                    disabled={deletingId === block.id}
                    aria-label={`Open up ${block.blockedDate}`}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 border border-line px-2.5 text-[12px] font-semibold text-ink transition-colors hover:border-f1 hover:text-f1 disabled:opacity-50"
                  >
                    {deletingId === block.id ? (
                      <Spinner size={13} />
                    ) : (
                      <Trash size={14} />
                    )}
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
