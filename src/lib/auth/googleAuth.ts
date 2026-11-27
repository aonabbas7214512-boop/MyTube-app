import { Preferences } from "@capacitor/preferences";
import { detectPlatform } from "@/lib/capacitor/nativeBridge";
import type { AuthUser } from "@/types/mytube";

const AUTH_STORAGE_KEY = "mytube:auth_user:v1";
const TOKEN_STORAGE_KEY = "mytube:google_token:v1";

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (response: GoogleTokenResponse) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => GoogleTokenClient;
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

function ensureGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing && window.google?.accounts?.oauth2) {
      resolve();
      return;
    }

    const script = existing ?? document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;

    const timeout = setTimeout(() => {
      gisLoadPromise = null;
      reject(new Error("Timed out loading Google Sign-In. Check your internet connection."));
    }, 8000);

    script.onload = () => {
      clearTimeout(timeout);
      if (window.google?.accounts?.oauth2) {
        resolve();
      } else {
        gisLoadPromise = null;
        reject(new Error("Google Sign-In service did not initialize properly."));
      }
    };

    script.onerror = () => {
      clearTimeout(timeout);
      gisLoadPromise = null;
      reject(
        new Error(
          "Could not reach Google Sign-In. Check your internet connection or try again.",
        ),
      );
    };

    if (!existing) {
      document.head.appendChild(script);
    }
  });

  return gisLoadPromise;
}

async function fetchGoogleUserProfile(accessToken: string): Promise<AuthUser> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error("Could not load your Google profile details. Please try again.");
  }

  const profile = (await res.json()) as {
    sub?: string;
    name?: string;
    email?: string;
    picture?: string;
  };

  if (!profile.sub || !profile.email) {
    throw new Error("Incomplete profile returned by Google.");
  }

  return {
    uid: profile.sub,
    name: profile.name || profile.email.split("@")[0] || "Learner",
    email: profile.email,
    avatar: profile.picture,
    provider: "google",
    signedInAt: Date.now(),
  };
}

export async function loadStoredAuthUser(): Promise<AuthUser | null> {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as AuthUser;
    }
  } catch {
    // Ignore localStorage parse errors
  }

  const { isNative } = detectPlatform();
  if (isNative) {
    try {
      const { value } = await Preferences.get({ key: AUTH_STORAGE_KEY });
      if (value) {
        return JSON.parse(value) as AuthUser;
      }
    } catch {
      // Ignore native Preferences errors
    }
  }

  return null;
}

export async function saveStoredAuthUser(
  user: AuthUser | null,
  accessToken?: string,
): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if (user) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      if (accessToken) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
      }
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore quota/storage errors
  }

  const { isNative } = detectPlatform();
  if (isNative) {
    try {
      if (user) {
        await Preferences.set({ key: AUTH_STORAGE_KEY, value: JSON.stringify(user) });
      } else {
        await Preferences.remove({ key: AUTH_STORAGE_KEY });
      }
    } catch {
      // Ignore native Preferences errors
    }
  }
}

/**
 * Handles OAuth implicit redirect tokens (`#access_token=...`) if returning from a redirect sign-in.
 */
export async function consumeGoogleRedirectResult(): Promise<AuthUser | null> {
  if (typeof window === "undefined" || !window.location.hash) return null;
  const hash = window.location.hash.replace(/^#/, "");
  if (!hash.includes("access_token=")) return null;

  const params = new URLSearchParams(hash);
  const accessToken = params.get("access_token");
  if (!accessToken) return null;

  // Strip sensitive token from URL bar cleanly
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);

  try {
    const user = await fetchGoogleUserProfile(accessToken);
    await saveStoredAuthUser(user, accessToken);
    return user;
  } catch {
    return null;
  }
}

export type GoogleSignInOutcome =
  | { ok: true; user: AuthUser }
  | { ok: false; error: string };

function mapGoogleOAuthError(code?: string, fallback?: string): string {
  switch (code) {
    case "popup_closed":
    case "user_cancel":
      return "Sign-in window was closed before completing. You can continue as a guest anytime.";
    case "popup_failed_to_open":
      return "Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.";
    case "access_denied":
      return "Google sign-in permission was cancelled. All courses and tools remain unlocked as a guest.";
    default:
      return (
        fallback ||
        "Could not complete Google Sign-In right now. You can continue learning as a guest."
      );
  }
}

export async function signInWithGoogleClient(): Promise<GoogleSignInOutcome> {
  if (typeof window === "undefined") {
    return { ok: false, error: "Sign-in is only available in the browser or app." };
  }

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      ok: false,
      error:
        "You appear to be offline. Connect to the internet to sign in, or continue studying offline as a guest.",
    };
  }

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return {
      ok: false,
      error:
        "Google Sign-In is not configured yet (set NEXT_PUBLIC_GOOGLE_CLIENT_ID). You can keep using all courses, notes, and Code Lab as a guest.",
    };
  }

  try {
    await ensureGoogleIdentityScript();
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Unable to load Google Sign-In. Continue as a guest or try again.",
    };
  }

  return new Promise<GoogleSignInOutcome>((resolve) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      resolve({
        ok: false,
        error: "Google Sign-In is unavailable in this browser view.",
      });
      return;
    }

    let settled = false;
    const finish = (outcome: GoogleSignInOutcome) => {
      if (settled) return;
      settled = true;
      resolve(outcome);
    };

    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: "openid email profile",
        callback: async (response) => {
          if (response.error || !response.access_token) {
            finish({
              ok: false,
              error: mapGoogleOAuthError(response.error, response.error_description),
            });
            return;
          }

          try {
            const user = await fetchGoogleUserProfile(response.access_token);
            await saveStoredAuthUser(user, response.access_token);
            finish({ ok: true, user });
          } catch (err) {
            finish({
              ok: false,
              error:
                err instanceof Error
                  ? err.message
                  : "Failed to fetch your Google profile.",
            });
          }
        },
        error_callback: (err) => {
          finish({
            ok: false,
            error: mapGoogleOAuthError(err.type, err.message),
          });
        },
      });

      tokenClient.requestAccessToken({ prompt: "select_account" });
    } catch {
      finish({
        ok: false,
        error: "Unable to open Google Sign-In. You can continue using MyTube as a guest.",
      });
    }
  });
}

export async function signOutGoogleClient(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      if (token && window.google?.accounts?.oauth2?.revoke) {
        window.google.accounts.oauth2.revoke(token);
      }
    } catch {
      // Ignore revoke errors
    }
  }

  await saveStoredAuthUser(null);
}
