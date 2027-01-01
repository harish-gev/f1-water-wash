"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ArrowLeft, ArrowRight, Lock, Shield, Spinner } from "@/components/ui/Icons";
import { adminLoginSchema } from "@/lib/validation";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError("");
    const parsed = adminLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_form";
        if (!errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: { message?: string; fields?: Record<string, string> };
      };
      if (!res.ok) {
        if (data.error?.fields) setFieldErrors(data.error.fields);
        setFormError(data.error?.message ?? "Unable to sign in. Please try again.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setFormError("Couldn't reach the sign-in service. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-7">
      {formError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 border border-f1/50 bg-f1/10 px-4 py-3 text-sm text-white"
        >
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-f1 text-[12px] font-bold leading-none text-white">
            !
          </span>
          <span className="leading-snug">{formError}</span>
        </div>
      )}

      <div>
        <label htmlFor="admin-email" className="field-label !text-white/65">
          Email address
        </label>
        <input
          id="admin-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          className="field-dark"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((prev) => ({ ...prev, email: "" }));
            setFormError("");
          }}
          placeholder="operator@example.com"
          aria-invalid={Boolean(fieldErrors.email)}
          aria-describedby={fieldErrors.email ? "admin-email-error" : undefined}
          disabled={submitting}
          required
        />
        {fieldErrors.email && (
          <p id="admin-email-error" className="mt-1.5 text-[12.5px] font-medium text-f1-bright">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="mt-4">
        <label htmlFor="admin-password" className="field-label !text-white/65">
          Password
        </label>
        <div className="relative">
          <input
            id="admin-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            className="field-dark !pr-20"
            style={{ paddingRight: "5rem" }}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setFieldErrors((prev) => ({ ...prev, password: "" }));
              setFormError("");
            }}
            placeholder="Enter your password"
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "admin-password-error" : undefined}
            disabled={submitting}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute inset-y-0 right-0 px-3 font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 transition-colors hover:text-white"
            aria-label={showPassword ? "Hide password" : "Show password"}
            tabIndex={-1}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="admin-password-error" className="mt-1.5 text-[12.5px] font-medium text-f1-bright">
            {fieldErrors.password}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="btn btn-primary btn-lg btn-block mt-6"
      >
        {submitting ? (
          <>
            <Spinner size={18} />
            Signing in…
          </>
        ) : (
          <>
            <Lock size={17} />
            Sign in to dashboard
            <ArrowRight size={17} />
          </>
        )}
      </button>

      <div className="mt-5 flex items-start gap-2.5 border-t border-white/10 pt-4 text-[12px] leading-relaxed text-white/42">
        <Shield size={15} className="mt-0.5 shrink-0 text-f1-bright" />
        <p>
          Protected by a secure, HTTP-only session cookie. Sessions expire after 8 hours
          of inactivity.
        </p>
      </div>

      <Link
        href="/"
        className="mt-5 inline-flex items-center gap-2 text-[13px] font-medium text-white/50 transition-colors hover:text-white"
      >
        <ArrowLeft size={15} />
        Back to F1 Car Wash
      </Link>
    </form>
  );
}
