import {
  ADMIN_EMAIL,
  getSupabaseClient,
  getTodayDateString,
  resolvePlanFromAmount,
} from "@/lib/supabase/client";
import {
  SANITIZED_MESSAGES,
  getSanitizedErrorMessage,
} from "@/lib/utils/formatError";
import type { PaymentRequestRecord, UserProfile } from "@/types/mytube";

const ADMIN_SESSION_STORAGE_KEY = "mytube:admin_direct_session:v1";

export function getConfiguredAdminPassword(): string {
  return process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "yaalimadad.110";
}

export function loadDirectAdminSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveDirectAdminSession(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, "1");
    } else {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function authenticateDirectAdmin(
  email: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const expectedPassword = getConfiguredAdminPassword();

  if (normalizedEmail !== ADMIN_EMAIL || password !== expectedPassword) {
    return {
      ok: false,
      error: "Invalid admin email or password.",
    };
  }

  // Also attempt Supabase password auth if an account exists so RLS policies recognize the session.
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
    } catch {
      // Ignore if admin uses direct credentials without Supabase Auth password user
    }
  }

  saveDirectAdminSession(true);
  return { ok: true };
}

export interface AdminDashboardData {
  profiles: UserProfile[];
  paymentRequests: PaymentRequestRecord[];
  error: string | null;
}

export async function fetchAdminDashboardData(): Promise<AdminDashboardData> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      profiles: [],
      paymentRequests: [],
      error: SANITIZED_MESSAGES.database,
    };
  }

  let firstSanitizedError: string | null = null;
  const recordError = (err: unknown) => {
    if (!firstSanitizedError) {
      firstSanitizedError = getSanitizedErrorMessage(
        err,
        "Unable to load data. Please retry.",
      );
    }
  };

  let profiles: UserProfile[] = [];
  let paymentRequests: PaymentRequestRecord[] = [];

  try {
    // 1. Load profiles
    const profileRes = await client
      .from("profiles")
      .select(
        "id, email, is_pro, is_admin, pro_expires_at, daily_run_count, last_run_date, created_at",
      )
      .order("last_run_date", { ascending: false });

    if (profileRes.error && profileRes.error.message?.toLowerCase().includes("column")) {
      const fallbackRes = await client
        .from("profiles")
        .select("id, email, is_pro, daily_run_count, last_run_date");
      if (fallbackRes.error) {
        recordError(fallbackRes.error);
      } else {
        profiles = (fallbackRes.data ?? []).map((row) => ({
          id: String(row.id),
          email: String(row.email ?? ""),
          is_pro: Boolean(row.is_pro),
          is_admin: String(row.email ?? "").toLowerCase() === ADMIN_EMAIL,
          pro_expires_at: null,
          daily_run_count: Number(row.daily_run_count ?? 0) || 0,
          last_run_date: String(row.last_run_date ?? getTodayDateString()),
        }));
      }
    } else if (profileRes.error) {
      recordError(profileRes.error);
    } else {
      profiles = (profileRes.data ?? []).map((row) => ({
        id: String(row.id),
        email: String(row.email ?? ""),
        is_pro: Boolean(row.is_pro),
        is_admin:
          Boolean(row.is_admin) ||
          String(row.email ?? "").toLowerCase() === ADMIN_EMAIL,
        pro_expires_at:
          typeof row.pro_expires_at === "string" ? row.pro_expires_at : null,
        daily_run_count: Number(row.daily_run_count ?? 0) || 0,
        last_run_date: String(row.last_run_date ?? getTodayDateString()),
        created_at: typeof row.created_at === "string" ? row.created_at : undefined,
      }));
    }

    // 2. Load payment_requests
    const reqRes = await client
      .from("payment_requests")
      .select(
        "id, user_id, user_email, trid, screenshot_url, status, amount, admin_note, created_at, reviewed_at",
      )
      .order("created_at", { ascending: false });

    if (reqRes.error) {
      recordError(reqRes.error);
    } else {
      paymentRequests = (reqRes.data ?? []).map((row) => ({
        id: String(row.id),
        user_id: row.user_id ? String(row.user_id) : null,
        user_email: String(row.user_email ?? ""),
        trid: String(row.trid ?? ""),
        screenshot_url: String(row.screenshot_url ?? ""),
        status:
          row.status === "approved" || row.status === "rejected"
            ? row.status
            : "pending",
        amount: Number(row.amount ?? 599) || 599,
        admin_note: typeof row.admin_note === "string" ? row.admin_note : null,
        created_at: String(row.created_at ?? new Date().toISOString()),
        reviewed_at: typeof row.reviewed_at === "string" ? row.reviewed_at : null,
      }));
    }
  } catch (err) {
    recordError(err);
  }

  return {
    profiles,
    paymentRequests,
    error: firstSanitizedError,
  };
}

export async function getSignedReceiptUrl(publicOrStoredUrl: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !publicOrStoredUrl) return null;

  const marker = "/receipts/";
  const idx = publicOrStoredUrl.indexOf(marker);
  if (idx === -1) return null;
  const objectPath = decodeURIComponent(publicOrStoredUrl.slice(idx + marker.length).split("?")[0]);
  if (!objectPath) return null;

  try {
    const { data, error } = await client.storage
      .from("receipts")
      .createSignedUrl(objectPath, 3600);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function approvePaymentRequest(
  req: PaymentRequestRecord,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: SANITIZED_MESSAGES.database };

  const nowIso = new Date().toISOString();
  const plan = resolvePlanFromAmount(req.amount);
  const expiresAt =
    plan.id === "lifetime"
      ? null
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const { error: reqErr } = await client
      .from("payment_requests")
      .update({
        status: "approved",
        reviewed_at: nowIso,
      })
      .eq("id", req.id);

    if (reqErr) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          reqErr,
          "Unable to approve this payment right now. Please try again.",
        ),
      };
    }

    if (req.user_id) {
      const { data: updatedRows, error: profErr } = await client
        .from("profiles")
        .update({
          is_pro: true,
          pro_expires_at: expiresAt,
        })
        .eq("id", req.user_id)
        .select("id");

      if (profErr) {
        return {
          ok: false,
          error: getSanitizedErrorMessage(profErr, SANITIZED_MESSAGES.database),
        };
      }

      if (!updatedRows || updatedRows.length === 0) {
        const { error: upsertErr } = await client.from("profiles").upsert(
          {
            id: req.user_id,
            email: req.user_email,
            is_pro: true,
            pro_expires_at: expiresAt,
            daily_run_count: 0,
            last_run_date: getTodayDateString(),
          },
          { onConflict: "id" },
        );
        if (upsertErr) {
          return {
            ok: false,
            error: getSanitizedErrorMessage(upsertErr, SANITIZED_MESSAGES.database),
          };
        }
      }
    } else if (req.user_email) {
      const trimmedEmail = req.user_email.trim();
      const { error: emailErr } = await client
        .from("profiles")
        .update({
          is_pro: true,
          pro_expires_at: expiresAt,
        })
        .ilike("email", trimmedEmail);

      if (emailErr) {
        return {
          ok: false,
          error: getSanitizedErrorMessage(emailErr, SANITIZED_MESSAGES.database),
        };
      }
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.database),
    };
  }
}

export async function rejectPaymentRequest(
  reqId: string,
  adminNote?: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: SANITIZED_MESSAGES.database };

  try {
    const { error } = await client
      .from("payment_requests")
      .update({
        status: "rejected",
        admin_note: adminNote?.trim() || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", reqId);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Unable to reject this request right now. Please try again.",
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.database),
    };
  }
}

export async function extendUserProBy30Days(
  profile: UserProfile,
): Promise<{ ok: true; nextExpiry: string } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: SANITIZED_MESSAGES.database };

  const currentExpiryMs = profile.pro_expires_at
    ? Date.parse(profile.pro_expires_at)
    : Number.NaN;
  const baseMs =
    !Number.isNaN(currentExpiryMs) && currentExpiryMs > Date.now()
      ? currentExpiryMs
      : Date.now();
  const nextExpiry = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const { error } = await client
      .from("profiles")
      .update({
        is_pro: true,
        pro_expires_at: nextExpiry,
      })
      .eq("id", profile.id);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(error, SANITIZED_MESSAGES.database),
      };
    }

    return { ok: true, nextExpiry };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.database),
    };
  }
}

export async function revokeUserPro(
  profileId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: SANITIZED_MESSAGES.database };

  try {
    const { error } = await client
      .from("profiles")
      .update({
        is_pro: false,
        pro_expires_at: null,
      })
      .eq("id", profileId);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(error, SANITIZED_MESSAGES.database),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(err, SANITIZED_MESSAGES.database),
    };
  }
}
