import { Preferences } from "@capacitor/preferences";
import { detectPlatform } from "@/lib/capacitor/nativeBridge";
import {
  getSupabaseClient,
  mapSupabaseUserToAuthUser,
} from "@/lib/supabase/client";
import { getSanitizedErrorMessage } from "@/lib/utils/formatError";
import type { AuthUser } from "@/types/mytube";

const AUTH_STORAGE_KEY = "mytube:auth_user:v1";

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

export async function saveStoredAuthUser(user: AuthUser | null): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if (user) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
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

export async function getSupabaseSessionAuthUser(): Promise<AuthUser | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user) {
      return null;
    }
    const mapped = mapSupabaseUserToAuthUser(data.session.user);
    await saveStoredAuthUser(mapped);
    return mapped;
  } catch {
    return null;
  }
}

export type GoogleSignInOutcome =
  | { ok: true; user: AuthUser | null; redirecting?: boolean }
  | { ok: false; error: string };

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

  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      error:
        "Authentication service is not configured. You can keep using all courses, notes, and Code Lab as a guest.",
    };
  }

  try {
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Could not start Google Sign-In right now. You can continue learning as a guest.",
        ),
      };
    }

    return { ok: true, user: null, redirecting: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to start Google Sign-In. You can continue using MyTube as a guest.",
      ),
    };
  }
}

export async function signOutGoogleClient(): Promise<void> {
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // Ignore network sign-out errors and clear local session cleanly
    }
  }

  await saveStoredAuthUser(null);
}
