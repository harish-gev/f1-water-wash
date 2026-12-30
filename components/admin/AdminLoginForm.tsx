"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { AlertCircle, ArrowRight, Lock, Spinner } from "@/components/ui/Icons";

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setError(payload?.error?.message ?? "Sign-in failed. Please try again.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="border border-white/12 bg-carbon">
      <div className="h-1 bg-f1" aria-hidden="true" />
      <div className="p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center bg-f1 text-white">
            <Lock size={22} />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
              Operator access
            </p>
            <h1 className="font-display text-[2.2rem] font-extrabold uppercase leading-none tracking-[0.01em] text-white">
              Admin sign in
            </h1>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-white/55">
          This page is for the F1 Car Wash operator only. Customers can{" "}
          <a
            href="/"
            className="font-semibold text-white underline decoration-f1 decoration-2 underline-offset-2"
          >
            book a wash here
          </a>
          .
        </p>

        {error && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 border border-f1/50 bg-f1/10 px-4 py-3 text-sm text-white"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0 text-f1-bright" />
            {error}
          </div>
        )}

        <div className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="adminEmail"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55"
            >
              Email
            </label>
            <input
              id="adminEmail"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="admin@f1carwash.in"
              className="field-dark"
            />
          </div>
          <div>
            <label
              htmlFor="adminPassword"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.12em] text-white/55"
            >
              Password
            </label>
            <input
              id="adminPassword"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your admin password"
              className="field-dark"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn btn-primary btn-lg btn-block mt-7"
        >
          {submitting ? (
            <>
              <Spinner size={18} />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={18} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
