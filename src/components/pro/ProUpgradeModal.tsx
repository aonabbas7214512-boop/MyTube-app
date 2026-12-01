"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { useMyTube } from "@/context/MyTubeProvider";
import {
  MAX_RECEIPT_FILE_BYTES,
  PRO_PLANS,
  type ProPlanKey,
} from "@/lib/supabase/client";
import {
  SANITIZED_MESSAGES,
  getSanitizedUploadErrorMessage,
} from "@/lib/utils/formatError";

export function ProUpgradeModal() {
  const {
    user,
    proModalOpen,
    setProModalOpen,
    setSystemNotice,
    pendingTrid,
    submitProPayment,
    isPro,
    runsRemaining,
  } = useMyTube();

  const [selectedPlan, setSelectedPlan] = useState<ProPlanKey>("monthly");
  const [emailInput, setEmailInput] = useState("");
  const [tridInput, setTridInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!proModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [proModalOpen, setProModalOpen]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  if (!proModalOpen) return null;

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      const input = document.createElement("input");
      input.value = value;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!file) return;

    const validTypes = [
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
    ];
    const validExt = /\.(png|jpe?g|webp)$/i.test(file.name);
    if (!validTypes.includes(file.type) && !validExt) {
      setFormError(SANITIZED_MESSAGES.fileIo);
      return;
    }

    if (file.size > MAX_RECEIPT_FILE_BYTES) {
      setFormError(SANITIZED_MESSAGES.screenshotUpload);
      return;
    }

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    previewUrlRef.current = objectUrl;
    setFormError(null);
    setSelectedFile(file);
    setPreviewUrl(objectUrl);
  };

  const handleRemoveScreenshot = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTrid = tridInput.trim();
    const resolvedEmail = user?.email || emailInput.trim();

    if (!user && (!resolvedEmail || !resolvedEmail.includes("@"))) {
      setFormError("Please enter a valid email address so we can activate your account.");
      return;
    }

    if (!cleanedTrid || cleanedTrid.length < 4) {
      setFormError("Please enter a valid Transaction ID (TRID) from EasyPaisa or NayaPay.");
      return;
    }

    if (!selectedFile) {
      setFormError("Please upload your payment screenshot before submitting.");
      return;
    }

    setFormError(null);
    setSubmitting(true);
    try {
      const outcome = await submitProPayment({
        trid: cleanedTrid,
        file: selectedFile,
        emailOverride: resolvedEmail,
        plan: selectedPlan,
      });

      if (!outcome.ok) {
        setFormError(outcome.error);
        setSystemNotice(outcome.error);
        return;
      }

      setJustSubmitted(true);
      setSystemNotice(
        `Payment proof submitted (${PRO_PLANS[selectedPlan].label})! Waiting for admin approval.`,
      );
      handleRemoveScreenshot();
      setTridInput("");
    } catch (err) {
      const sanitized = getSanitizedUploadErrorMessage(err);
      setFormError(sanitized);
      setSystemNotice(sanitized);
    } finally {
      setSubmitting(false);
    }
  };

  const activePlan = PRO_PLANS[selectedPlan];
  const showPendingConfirmation = !isPro && (justSubmitted || Boolean(pendingTrid));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-modal-title"
      onClick={() => setProModalOpen(false)}
    >
      <div
        className="glass-panel-strong relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0e0e13] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#00E5FF]/40 bg-gradient-to-br from-[#00E5FF]/20 to-[#6366F1]/25 text-[#00E5FF]">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="pro-modal-title" className="text-lg font-bold text-white">
                  MyTube Pro
                </h2>
                <span className="rounded-full border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#00E5FF]">
                  {activePlan.badge}
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                {isPro
                  ? "Your account currently has active Pro access."
                  : runsRemaining === 0
                    ? "You reached today's 15 free runs. Upgrade for unlimited execution."
                    : "Unlock unlimited cloud runs and priority tools."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setProModalOpen(false)}
            aria-label="Close upgrade modal"
            className="rounded-lg border border-white/[0.08] bg-white/[0.03] p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Features List */}
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00E5FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Included with MyTube Pro</span>
          </p>
          <ul className="space-y-2 text-xs text-zinc-200">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Unlimited Cloud Code Runs (no 15/day cap)</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Multi-Language File Export &amp; Import</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Priority AI Debugging &amp; Course Access</span>
            </li>
          </ul>
        </div>

        {/* Plan Selector & Live Payment Account Cards */}
        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {(["monthly", "lifetime"] as const).map((planKey) => {
              const plan = PRO_PLANS[planKey];
              const active = selectedPlan === planKey;
              return (
                <button
                  key={planKey}
                  type="button"
                  onClick={() => setSelectedPlan(planKey)}
                  className={`rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? "border-[#00E5FF]/60 bg-[#00E5FF]/10 text-white"
                      : "border-white/[0.1] bg-white/[0.02] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
                  }`}
                >
                  <p className="text-xs font-semibold">{plan.label}</p>
                  <p className="text-[11px] text-[#00E5FF]">
                    {plan.amount.toLocaleString()} PKR
                    {plan.durationDays ? " / 30 days" : " one-time"}
                  </p>
                </button>
              );
            })}
          </div>

          <p className="text-xs font-semibold text-zinc-300">
            1. Send{" "}
            <span className="text-white">
              {activePlan.amount.toLocaleString()} PKR
            </span>{" "}
            to either account below:
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* EasyPaisa */}
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300">EasyPaisa</span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200">
                  Instant
                </span>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                <div>
                  <span className="text-[11px] text-zinc-400">Account Title</span>
                  <p className="font-medium text-white">Syed Aon Abbas</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div>
                    <span className="text-[11px] text-zinc-400">Account Number</span>
                    <p className="font-mono font-semibold text-emerald-200">
                      03114000514
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy("easypaisa", "03114000514")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/25"
                  >
                    {copiedKey === "easypaisa" ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* NayaPay */}
            <div className="rounded-xl border border-[#6366F1]/35 bg-[#6366F1]/[0.08] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#c7d2fe]">NayaPay</span>
                <span className="rounded bg-[#6366F1]/25 px-1.5 py-0.5 text-[10px] font-medium text-[#e0e7ff]">
                  Wallet / Raast
                </span>
              </div>
              <div className="mt-2 space-y-1.5 text-xs">
                <div>
                  <span className="text-[11px] text-zinc-400">Account Title</span>
                  <p className="font-medium text-white">Syed Aon Abbas</p>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] text-zinc-400">NayaPay ID</span>
                    <p className="truncate font-mono text-[11px] font-semibold text-[#c7d2fe]">
                      syed.aon.694@nayapay
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy("nayapay-id", "syed.aon.694@nayapay")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#6366F1]/40 bg-[#6366F1]/20 px-2.5 py-1 text-[11px] font-medium text-[#e0e7ff] hover:bg-[#6366F1]/30"
                  >
                    {copiedKey === "nayapay-id" ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-zinc-400">Mobile Number</span>
                    <p className="font-mono font-semibold text-zinc-100">03114000514</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopy("nayapay-num", "03114000514")}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1]"
                  >
                    {copiedKey === "nayapay-num" ? (
                      <>
                        <Check className="h-3 w-3" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* In-App Screenshot & TRID Submission Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          <p className="text-xs font-semibold text-zinc-300">
            2. Submit your TRID &amp; payment screenshot for verification:
          </p>

          {user ? (
            <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px]">
              <span className="text-zinc-400">Activating account:</span>
              <span className="font-medium text-white">{user.email}</span>
            </div>
          ) : (
            <div>
              <label
                htmlFor="mytube-pro-email"
                className="block text-[11px] font-medium text-zinc-400"
              >
                Your Account Email
              </label>
              <input
                id="mytube-pro-email"
                type="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="you@gmail.com"
                className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="mytube-pro-trid"
              className="block text-[11px] font-medium text-zinc-400"
            >
              Transaction ID (TRID)
            </label>
            <input
              id="mytube-pro-trid"
              type="text"
              value={tridInput}
              onChange={(e) => {
                setTridInput(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder={
                pendingTrid?.trid
                  ? `Last submitted: ${pendingTrid.trid}`
                  : "e.g. 24098123456"
              }
              className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
            />
          </div>

          {/* Payment Screenshot Upload & Instant Preview */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.webp"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload payment screenshot"
            />

            {!previewUrl ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#00E5FF]/35 bg-[#00E5FF]/[0.05] px-4 py-3 text-xs font-medium text-[#00E5FF] transition-colors hover:border-[#00E5FF]/60 hover:bg-[#00E5FF]/10"
              >
                <Camera className="h-4 w-4" />
                <span>📷 Upload Payment Screenshot</span>
                <span className="text-[10px] text-zinc-400">
                  (.png, .jpg, .webp)
                </span>
              </button>
            ) : (
              <div className="rounded-xl border border-white/[0.12] bg-[#08080b] p-3">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Payment screenshot preview"
                    className="h-16 w-16 shrink-0 rounded-lg border border-white/[0.1] object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">
                      {selectedFile?.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {selectedFile
                        ? `${Math.max(1, Math.round(selectedFile.size / 1024))} KB ready`
                        : "Ready to upload"}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-md border border-white/[0.12] bg-white/[0.05] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Replace</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveScreenshot}
                        className="inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-500/15 px-3 py-2 text-[11px] font-medium text-red-200"
            >
              {formError}
            </div>
          )}

          {showPendingConfirmation && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 p-3 text-xs text-[#cffafe]"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5FF]" />
              <div>
                <p className="font-medium text-white">
                  Payment submitted! Screenshot &amp; TRID received. Your account will automatically activate once confirmed by admin.
                </p>
                {pendingTrid?.trid && (
                  <p className="mt-1 font-mono text-[11px] text-[#00E5FF]">
                    Recorded TRID: {pendingTrid.trid}
                  </p>
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-[#0a0a0c] shadow-[0_0_20px_rgba(0,229,255,0.2)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Uploading Screenshot &amp; Submitting...</span>
              </>
            ) : (
              <>
                <Zap className="h-3.5 w-3.5 fill-current" />
                <span>Submit Payment for Verification</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
