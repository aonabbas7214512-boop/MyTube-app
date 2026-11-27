import type { UserPreferences } from "@/types/mytube";

const PREFS_KEY = "mytube:prefs:v1";

export const DEFAULT_PREFERENCES: UserPreferences = {
  playbackSpeed: 1,
  autoNext: true,
  minimalPlayerMode: true,
  deepWorkDefault: false,
  activeTrackFilter: "all",
};

export function loadLocalPreferences(): UserPreferences {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveLocalPreferences(prefs: UserPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota / privacy mode errors gracefully
  }
}
