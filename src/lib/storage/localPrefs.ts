import type { TrackId, UserPreferences } from "@/types/mytube";

const PREFS_KEY = "mytube:prefs:v2";
const LEGACY_PREFS_KEY = "mytube:prefs:v1";

const VALID_TRACK_IDS = new Set<TrackId>([
  "web-dev",
  "backend-systems",
  "ai-llms",
  "dsa-cs",
  "mobile-eng",
  "cloud-devops",
  "database-systems",
  "robotics-ai",
]);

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
    // Clear legacy v1 prefs & outdated last-lecture snapshots from older catalogs
    if (window.localStorage.getItem(LEGACY_PREFS_KEY)) {
      window.localStorage.removeItem(LEGACY_PREFS_KEY);
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("mytube:last_lecture:")) {
          window.localStorage.removeItem(key);
        }
      }
    }

    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const validFilter =
      parsed.activeTrackFilter === "all" ||
      (parsed.activeTrackFilter && VALID_TRACK_IDS.has(parsed.activeTrackFilter))
        ? parsed.activeTrackFilter
        : "all";

    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      activeTrackFilter: validFilter,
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
