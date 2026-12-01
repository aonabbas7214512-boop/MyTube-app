import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import {
  SANITIZED_MESSAGES,
  getSanitizedErrorMessage,
  getSanitizedUploadErrorMessage,
} from "@/lib/utils/formatError";
import type { AuthUser, ProVerificationRecord, UserProfile } from "@/types/mytube";

export const FREE_DAILY_RUN_LIMIT = 15;
export const MAX_RECEIPT_FILE_BYTES = 5 * 1024 * 1024;
export const ADMIN_EMAIL = "aonabbas7214512@gmail.com";

export type ProPlanKey = "monthly" | "lifetime";

export const PRO_PLANS: Record<
  ProPlanKey,
  { id: ProPlanKey; label: string; badge: string; amount: number; durationDays: number | null }
> = {
  monthly: {
    id: "monthly",
    label: "Pro Monthly",
    badge: "599 PKR / Month",
    amount: 599,
    durationDays: 30,
  },
  lifetime: {
    id: "lifetime",
    label: "Pro Lifetime",
    badge: "4,999 PKR One-Time",
    amount: 4999,
    durationDays: null,
  },
};

export function resolvePlanFromAmount(amount?: number | null): {
  id: ProPlanKey;
  label: string;
  amount: number;
} {
  const numericAmount = Number(amount ?? 599) || 599;
  if (numericAmount >= 4000) {
    return {
      id: "lifetime",
      label: PRO_PLANS.lifetime.label,
      amount: numericAmount,
    };
  }
  return {
    id: "monthly",
    label: PRO_PLANS.monthly.label,
    amount: numericAmount,
  };
}

const PROFILE_CACHE_PREFIX = "mytube:user_profile:v1:";
const GUEST_QUOTA_KEY = "mytube:guest_run_quota:v1";
const PENDING_TRID_KEY = "mytube:pro_pending_trid:v1";

let supabaseClient: SupabaseClient | null = null;

export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (supabaseClient) return supabaseClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    return null;
  }

  supabaseClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  return supabaseClient;
}

export function mapSupabaseUserToAuthUser(sbUser: User): AuthUser {
  const meta = (sbUser.user_metadata ?? {}) as Record<string, unknown>;
  const email =
    sbUser.email ||
    (typeof meta.email === "string" ? meta.email : "") ||
    "learner@mytube.local";
  const name =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    email.split("@")[0] ||
    "Learner";
  const avatar =
    (typeof meta.avatar_url === "string" && meta.avatar_url.trim()) ||
    (typeof meta.picture === "string" && meta.picture.trim()) ||
    undefined;

  return {
    uid: sbUser.id,
    name,
    email,
    avatar,
    provider: "google",
    signedInAt: Date.now(),
  };
}

export function isProExpired(profile: Pick<UserProfile, "is_pro" | "pro_expires_at">): boolean {
  if (!profile.is_pro || !profile.pro_expires_at) return false;
  const expiryMs = Date.parse(profile.pro_expires_at);
  return !Number.isNaN(expiryMs) && expiryMs <= Date.now();
}

export function resolveProfileState(profile: UserProfile): {
  profile: UserProfile;
  expiredNow: boolean;
  dateResetNow: boolean;
} {
  const today = getTodayDateString();
  const dateResetNow = !profile.last_run_date || profile.last_run_date < today;
  const expiredNow = isProExpired(profile);

  return {
    profile: {
      ...profile,
      is_pro: expiredNow ? false : profile.is_pro,
      is_admin:
        Boolean(profile.is_admin) ||
        profile.email.toLowerCase() === ADMIN_EMAIL,
      daily_run_count: dateResetNow ? 0 : profile.daily_run_count,
      last_run_date: dateResetNow ? today : profile.last_run_date,
    },
    expiredNow,
    dateResetNow,
  };
}

export function loadCachedUserProfile(uid: string): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    if (!parsed || typeof parsed.id !== "string") return null;
    return resolveProfileState(parsed).profile;
  } catch {
    return null;
  }
}

export function saveCachedUserProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${PROFILE_CACHE_PREFIX}${profile.id}`,
      JSON.stringify(profile),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export async function expireUserProInDatabase(profile: UserProfile): Promise<UserProfile> {
  const updated: UserProfile = {
    ...profile,
    is_pro: false,
  };
  saveCachedUserProfile(updated);

  const client = getSupabaseClient();
  if (client) {
    try {
      await client
        .from("profiles")
        .update({ is_pro: false })
        .eq("id", profile.id);
    } catch {
      // Offline or RLS fallback: local cache is already updated
    }
  }
  return updated;
}

export async function syncUserProfile(authUser: AuthUser): Promise<UserProfile> {
  const today = getTodayDateString();
  const cached = loadCachedUserProfile(authUser.uid);
  const fallback: UserProfile = cached ?? {
    id: authUser.uid,
    email: authUser.email,
    is_pro: false,
    is_admin: authUser.email.toLowerCase() === ADMIN_EMAIL,
    pro_expires_at: null,
    daily_run_count: 0,
    last_run_date: today,
  };

  const client = getSupabaseClient();
  if (!client) {
    saveCachedUserProfile(fallback);
    return fallback;
  }

  try {
    let { data, error } = await client
      .from("profiles")
      .select("id, email, is_pro, is_admin, pro_expires_at, daily_run_count, last_run_date")
      .eq("id", authUser.uid)
      .maybeSingle();

    if (error && error.message?.toLowerCase().includes("column")) {
      const legacyRes = await client
        .from("profiles")
        .select("id, email, is_pro, daily_run_count, last_run_date")
        .eq("id", authUser.uid)
        .maybeSingle();
      data = legacyRes.data
        ? {
            ...legacyRes.data,
            is_admin: false,
            pro_expires_at: null,
          }
        : null;
      error = legacyRes.error;
    }

    if (error) {
      saveCachedUserProfile(fallback);
      return fallback;
    }

    if (!data) {
      let approvedFallback: { is_pro: boolean; pro_expires_at: string | null } = {
        is_pro: false,
        pro_expires_at: null,
      };

      const approvedReqRes = await client
        .from("payment_requests")
        .select("amount, reviewed_at, created_at")
        .eq("status", "approved")
        .or(`user_id.eq.${authUser.uid},user_email.ilike.${authUser.email.trim()}`)
        .order("reviewed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!approvedReqRes.error && approvedReqRes.data) {
        const plan = resolvePlanFromAmount(approvedReqRes.data.amount);
        if (plan.id === "lifetime") {
          approvedFallback = { is_pro: true, pro_expires_at: null };
        } else {
          const baseDate =
            approvedReqRes.data.reviewed_at || approvedReqRes.data.created_at;
          const baseMs = baseDate ? Date.parse(baseDate) : Date.now();
          const expIso = new Date(
            (Number.isNaN(baseMs) ? Date.now() : baseMs) + 30 * 24 * 60 * 60 * 1000,
          ).toISOString();
          if (Date.parse(expIso) > Date.now()) {
            approvedFallback = { is_pro: true, pro_expires_at: expIso };
          }
        }
      }

      const freshProfile: UserProfile = {
        id: authUser.uid,
        email: authUser.email,
        is_pro: approvedFallback.is_pro,
        is_admin: authUser.email.toLowerCase() === ADMIN_EMAIL,
        pro_expires_at: approvedFallback.pro_expires_at,
        daily_run_count: 0,
        last_run_date: today,
      };
      await client.from("profiles").upsert(
        {
          id: freshProfile.id,
          email: freshProfile.email,
          is_pro: freshProfile.is_pro,
          pro_expires_at: freshProfile.pro_expires_at,
          daily_run_count: freshProfile.daily_run_count,
          last_run_date: freshProfile.last_run_date,
        },
        { onConflict: "id" },
      );
      saveCachedUserProfile(freshProfile);
      return freshProfile;
    }

    const rawDate =
      typeof data.last_run_date === "string" ? data.last_run_date.slice(0, 10) : "";
    const resolvedEmail =
      typeof data.email === "string" && data.email.trim()
        ? data.email
        : authUser.email;

    let dbIsPro = Boolean(data.is_pro);
    let dbProExpiresAt =
      typeof (data as { pro_expires_at?: string | null }).pro_expires_at ===
      "string"
        ? (data as { pro_expires_at: string }).pro_expires_at
        : null;

    // Reconcile approved payment_requests if admin approved by email or before profile sync
    if (!dbIsPro) {
      const approvedReqRes = await client
        .from("payment_requests")
        .select("amount, reviewed_at, created_at")
        .eq("status", "approved")
        .or(`user_id.eq.${authUser.uid},user_email.ilike.${resolvedEmail.trim()}`)
        .order("reviewed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!approvedReqRes.error && approvedReqRes.data) {
        const plan = resolvePlanFromAmount(approvedReqRes.data.amount);
        if (plan.id === "lifetime") {
          dbIsPro = true;
          dbProExpiresAt = null;
        } else {
          const baseDate =
            approvedReqRes.data.reviewed_at || approvedReqRes.data.created_at;
          const baseMs = baseDate ? Date.parse(baseDate) : Date.now();
          const expIso = new Date(
            (Number.isNaN(baseMs) ? Date.now() : baseMs) + 30 * 24 * 60 * 60 * 1000,
          ).toISOString();
          if (Date.parse(expIso) > Date.now()) {
            dbIsPro = true;
            dbProExpiresAt = expIso;
          }
        }
        if (dbIsPro) {
          await client
            .from("profiles")
            .update({ is_pro: true, pro_expires_at: dbProExpiresAt })
            .eq("id", authUser.uid);
        }
      }
    }

    const baseProfile: UserProfile = {
      id: authUser.uid,
      email: resolvedEmail,
      is_pro: dbIsPro,
      is_admin:
        Boolean((data as { is_admin?: boolean }).is_admin) ||
        resolvedEmail.toLowerCase() === ADMIN_EMAIL,
      pro_expires_at: dbProExpiresAt,
      daily_run_count: Math.max(0, Number(data.daily_run_count ?? 0) || 0),
      last_run_date: rawDate || today,
    };

    const { profile: resolved, expiredNow, dateResetNow } =
      resolveProfileState(baseProfile);

    if (expiredNow || dateResetNow || data.email !== resolved.email) {
      await client
        .from("profiles")
        .update({
          email: resolved.email,
          is_pro: resolved.is_pro,
          daily_run_count: resolved.daily_run_count,
          last_run_date: resolved.last_run_date,
        })
        .eq("id", resolved.id);
    }

    saveCachedUserProfile(resolved);
    return resolved;
  } catch {
    saveCachedUserProfile(fallback);
    return fallback;
  }
}

export async function incrementUserProfileRun(
  current: UserProfile,
): Promise<UserProfile> {
  const { profile: normalized } = resolveProfileState(current);
  const nextProfile: UserProfile = {
    ...normalized,
    daily_run_count: normalized.daily_run_count + 1,
    last_run_date: getTodayDateString(),
  };

  saveCachedUserProfile(nextProfile);

  const client = getSupabaseClient();
  if (client) {
    try {
      await client
        .from("profiles")
        .upsert(
          {
            id: nextProfile.id,
            email: nextProfile.email,
            is_pro: nextProfile.is_pro,
            daily_run_count: nextProfile.daily_run_count,
            last_run_date: nextProfile.last_run_date,
          },
          { onConflict: "id" },
        );
    } catch {
      // Offline or RLS error: keep local count so user isn't disrupted offline
    }
  }

  return nextProfile;
}

export interface GuestQuotaState {
  date: string;
  count: number;
}

export function loadGuestQuotaState(): GuestQuotaState {
  const today = getTodayDateString();
  if (typeof window === "undefined") {
    return { date: today, count: 0 };
  }

  try {
    const raw = window.localStorage.getItem(GUEST_QUOTA_KEY);
    if (!raw) return { date: today, count: 0 };
    const parsed = JSON.parse(raw) as Partial<GuestQuotaState>;
    const date = typeof parsed.date === "string" ? parsed.date : "";
    if (!date || date < today) {
      const resetState = { date: today, count: 0 };
      window.localStorage.setItem(GUEST_QUOTA_KEY, JSON.stringify(resetState));
      return resetState;
    }
    return {
      date,
      count: Math.max(0, Number(parsed.count ?? 0) || 0),
    };
  } catch {
    return { date: today, count: 0 };
  }
}

export function incrementGuestQuotaState(): GuestQuotaState {
  const current = loadGuestQuotaState();
  const next: GuestQuotaState = {
    date: getTodayDateString(),
    count: current.count + 1,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(GUEST_QUOTA_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function loadPendingProTrid(uid?: string): ProVerificationRecord | null {
  if (typeof window === "undefined") return null;
  const key = uid ? `${PENDING_TRID_KEY}:${uid}` : PENDING_TRID_KEY;
  try {
    const raw =
      window.localStorage.getItem(key) ??
      window.localStorage.getItem(PENDING_TRID_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ProVerificationRecord;
    return parsed?.trid ? parsed : null;
  } catch {
    return null;
  }
}

export type SubmitPaymentOutcome =
  | { ok: true; record: ProVerificationRecord }
  | { ok: false; error: string };

async function compressReceiptToDataUrl(file: File): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const rawDataUrl = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl) return null;

  return new Promise<string | null>((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        const compressed = canvas.toDataURL("image/jpeg", 0.72);
        resolve(compressed || rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export async function submitProPaymentWithReceipt(params: {
  trid: string;
  file: File;
  authUser: AuthUser | null;
  emailOverride?: string;
  plan?: ProPlanKey;
}): Promise<SubmitPaymentOutcome> {
  const cleanedTrid = params.trid.trim();
  const planMeta = PRO_PLANS[params.plan ?? "monthly"];

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      ok: false,
      error: SANITIZED_MESSAGES.network,
    };
  }

  if (params.file.size > MAX_RECEIPT_FILE_BYTES) {
    return {
      ok: false,
      error: SANITIZED_MESSAGES.screenshotUpload,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error: SANITIZED_MESSAGES.database,
    };
  }

  let sessionUid: string | null = null;
  let sessionEmail = "";
  try {
    const { data: sessionData } = await client.auth.getSession();
    sessionUid = sessionData.session?.user?.id ?? null;
    sessionEmail = sessionData.session?.user?.email?.trim() ?? "";
  } catch {
    sessionUid = null;
  }

  const resolvedUid = sessionUid ?? params.authUser?.uid ?? null;
  const userEmail = (
    sessionEmail ||
    params.authUser?.email ||
    params.emailOverride ||
    ""
  ).trim();

  if (!userEmail) {
    return {
      ok: false,
      error: "Please enter your account email or sign in with Google first.",
    };
  }

  const ownerSegment = resolvedUid || "guest";
  const storagePath = `${ownerSegment}/${Date.now()}_receipt.jpg`;

  try {
    let screenshotUrl = "";
    const { error: uploadError } = await client.storage
      .from("receipts")
      .upload(storagePath, params.file, {
        contentType: params.file.type || "image/jpeg",
        upsert: false,
      });

    if (!uploadError) {
      const { data: urlData } = client.storage
        .from("receipts")
        .getPublicUrl(storagePath);
      screenshotUrl = urlData.publicUrl;
    } else {
      // Fallback when Supabase `receipts` bucket is not created yet or storage RLS denies anon upload
      const dataUrlFallback = await compressReceiptToDataUrl(params.file);
      if (!dataUrlFallback) {
        return {
          ok: false,
          error: getSanitizedUploadErrorMessage(uploadError),
        };
      }
      screenshotUrl = dataUrlFallback;
    }

    const basePayload = {
      user_id: resolvedUid,
      user_email: userEmail,
      trid: cleanedTrid,
      screenshot_url: screenshotUrl,
      status: "pending",
      amount: planMeta.amount,
    };

    let { error: insertError } = await client
      .from("payment_requests")
      .insert(basePayload);

    // Retry with null user_id only if a stale local UID tripped a foreign key constraint
    if (
      insertError &&
      resolvedUid &&
      /foreign key/i.test(`${insertError.message} ${insertError.details ?? ""}`)
    ) {
      const retryRes = await client
        .from("payment_requests")
        .insert({ ...basePayload, user_id: null });
      insertError = retryRes.error;
    }

    if (insertError) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          insertError,
          "Unable to submit payment request. Please verify your connection or sign in and try again.",
        ),
      };
    }

    const record: ProVerificationRecord = {
      trid: cleanedTrid,
      screenshotUrl,
      submittedAt: Date.now(),
      status: "pending",
      email: userEmail,
    };

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(PENDING_TRID_KEY, JSON.stringify(record));
        if (resolvedUid) {
          window.localStorage.setItem(
            `${PENDING_TRID_KEY}:${resolvedUid}`,
            JSON.stringify(record),
          );
        }
      } catch {
        // Ignore storage errors
      }
    }

    return { ok: true, record };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to submit payment request right now. Please try again.",
      ),
    };
  }
}
