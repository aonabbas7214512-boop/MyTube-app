import {
  extractPlaylistId,
  extractVideoId,
  fetchYouTubePlaylist,
  type FetchedPlaylistItem,
} from "@/lib/import/playlistImporter";
import { getSupabaseClient } from "@/lib/supabase/client";
import {
  SANITIZED_MESSAGES,
  getSanitizedErrorMessage,
} from "@/lib/utils/formatError";
import type {
  Course,
  CoursePlaylistRecord,
  Lecture,
  TrackId,
} from "@/types/mytube";

const GLOBAL_PLAYLISTS_CACHE_KEY = "mytube:global_playlists_cache:v1";
const PERSONAL_PLAYLISTS_CACHE_PREFIX = "mytube:personal_playlists_cache:v1:";
const PLAYLIST_ITEMS_CACHE_PREFIX = "mytube:playlist_items_cache:v1:";
const DEFAULT_FALLBACK_VIDEO_ID = "SqcY0GlETPk";

export const COURSE_CATEGORY_OPTIONS = [
  "Web Development",
  "Python",
  "C++ & Systems",
  "Data Structures",
  "Backend & APIs",
  "AI & LLMs",
  "Mobile Engineering",
  "Cloud & DevOps",
  "Databases",
  "Robotics & AI",
] as const;

export function parseYouTubePlaylistId(input: string): string | null {
  return extractPlaylistId(input);
}

export function buildPlaylistThumbnailUrl(
  rawUrlOrVideoId?: string | null,
  customThumbnailUrl?: string | null,
): string {
  const trimmedCustom = customThumbnailUrl?.trim();
  if (trimmedCustom) return trimmedCustom;

  const extractedVid = rawUrlOrVideoId
    ? extractVideoId(rawUrlOrVideoId)
    : null;
  const targetVideoId = extractedVid || DEFAULT_FALLBACK_VIDEO_ID;
  return `https://img.youtube.com/vi/${targetVideoId}/hqdefault.jpg`;
}

export function mapCategoryToTrackId(category: string): TrackId {
  const lower = category.trim().toLowerCase();
  if (
    lower.includes("web") ||
    lower.includes("react") ||
    lower.includes("next") ||
    lower.includes("frontend") ||
    lower.includes("html") ||
    lower.includes("css") ||
    lower.includes("js") ||
    lower.includes("typescript")
  ) {
    return "web-dev";
  }
  if (
    lower.includes("backend") ||
    lower.includes("node") ||
    lower.includes("api") ||
    lower.includes("php") ||
    lower.includes("distributed")
  ) {
    return "backend-systems";
  }
  if (
    lower.includes("python") ||
    lower.includes("ai") ||
    lower.includes("ml") ||
    lower.includes("llm") ||
    lower.includes("machine")
  ) {
    return "ai-llms";
  }
  if (
    lower.includes("c++") ||
    lower.includes("cpp") ||
    lower.includes("data structure") ||
    lower.includes("dsa") ||
    lower.includes("algorithm") ||
    lower.includes("system")
  ) {
    return "dsa-cs";
  }
  if (
    lower.includes("mobile") ||
    lower.includes("android") ||
    lower.includes("flutter") ||
    lower.includes("ios")
  ) {
    return "mobile-eng";
  }
  if (
    lower.includes("cloud") ||
    lower.includes("devops") ||
    lower.includes("docker") ||
    lower.includes("aws")
  ) {
    return "cloud-devops";
  }
  if (
    lower.includes("database") ||
    lower.includes("sql") ||
    lower.includes("mongo") ||
    lower.includes("postgres")
  ) {
    return "database-systems";
  }
  if (lower.includes("robot") || lower.includes("ros")) {
    return "robotics-ai";
  }
  return "web-dev";
}

function loadCachedRows(key: string): CoursePlaylistRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CoursePlaylistRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCachedRows(key: string, rows: CoursePlaylistRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCachedPlaylistItems(
  playlistId: string,
): FetchedPlaylistItem[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      `${PLAYLIST_ITEMS_CACHE_PREFIX}${playlistId}`,
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FetchedPlaylistItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveCachedPlaylistItems(
  playlistId: string,
  items: FetchedPlaylistItem[],
): void {
  if (typeof window === "undefined" || items.length === 0) return;
  try {
    window.localStorage.setItem(
      `${PLAYLIST_ITEMS_CACHE_PREFIX}${playlistId}`,
      JSON.stringify(items),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function normalizePlaylistRow(row: Record<string, unknown>): CoursePlaylistRecord {
  return {
    id: String(row.id ?? ""),
    playlist_id: String(row.playlist_id ?? ""),
    title: String(row.title ?? "Untitled Playlist"),
    description: String(row.description ?? ""),
    category: String(row.category ?? "Web Development"),
    thumbnail_url:
      typeof row.thumbnail_url === "string" && row.thumbnail_url.trim()
        ? row.thumbnail_url.trim()
        : null,
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    is_global: row.is_global === undefined ? true : Boolean(row.is_global),
    created_by:
      typeof row.created_by === "string" && row.created_by.trim()
        ? row.created_by.trim()
        : null,
    display_order: Number(row.display_order ?? 0) || 0,
    created_at:
      typeof row.created_at === "string"
        ? row.created_at
        : new Date().toISOString(),
  };
}

export interface UserFeedPlaylistsResult {
  globalPlaylists: CoursePlaylistRecord[];
  personalPlaylists: CoursePlaylistRecord[];
}

/**
 * Fetches strictly scoped playlists for the active user:
 * - Global playlists: `is_global = true AND is_active = true`
 * - Personal playlists: `is_global = false AND created_by = currentUserId`
 */
export async function fetchUserFeedPlaylists(
  currentUserId?: string | null,
): Promise<UserFeedPlaylistsResult> {
  const cachedGlobal = loadCachedRows(GLOBAL_PLAYLISTS_CACHE_KEY);
  const cachedPersonal = currentUserId
    ? loadCachedRows(`${PERSONAL_PLAYLISTS_CACHE_PREFIX}${currentUserId}`)
    : [];

  const client = getSupabaseClient();
  if (!client) {
    return {
      globalPlaylists: cachedGlobal,
      personalPlaylists: cachedPersonal,
    };
  }

  try {
    const baseQuery = client
      .from("course_playlists")
      .select(
        "id, playlist_id, title, description, category, thumbnail_url, is_active, is_global, created_by, display_order, created_at",
      );

    const scopedQuery = currentUserId
      ? baseQuery.or(
          `and(is_global.eq.true,is_active.eq.true),and(is_global.eq.false,created_by.eq.${currentUserId})`,
        )
      : baseQuery.eq("is_global", true).eq("is_active", true);

    let { data, error } = await scopedQuery
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    // Graceful fallback if legacy table doesn't yet have display_order or is_global/created_by columns
    if (error && error.message?.toLowerCase().includes("column")) {
      const legacyRes = await client
        .from("course_playlists")
        .select(
          "id, playlist_id, title, description, category, thumbnail_url, is_active, created_at",
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      data = legacyRes.data
        ? legacyRes.data.map((r) => ({
            ...r,
            is_global: true,
            created_by: null,
            display_order: 0,
          }))
        : null;
      error = legacyRes.error;
    }

    if (error || !data) {
      return {
        globalPlaylists: cachedGlobal,
        personalPlaylists: cachedPersonal,
      };
    }

    const normalized = data.map((row) =>
      normalizePlaylistRow(row as Record<string, unknown>),
    );

    const globalPlaylists = normalized.filter(
      (r) => r.is_global && r.is_active,
    );
    const personalPlaylists = currentUserId
      ? normalized.filter(
          (r) => !r.is_global && r.created_by === currentUserId,
        )
      : [];

    saveCachedRows(GLOBAL_PLAYLISTS_CACHE_KEY, globalPlaylists);
    if (currentUserId) {
      saveCachedRows(
        `${PERSONAL_PLAYLISTS_CACHE_PREFIX}${currentUserId}`,
        personalPlaylists,
      );
    }

    return { globalPlaylists, personalPlaylists };
  } catch {
    return {
      globalPlaylists: cachedGlobal,
      personalPlaylists: cachedPersonal,
    };
  }
}

export async function fetchActivePlaylists(
  currentUserId?: string | null,
): Promise<CoursePlaylistRecord[]> {
  const { globalPlaylists } = await fetchUserFeedPlaylists(currentUserId);
  return globalPlaylists;
}

export async function fetchAllPlaylistsForAdmin(
  scope: "global" | "all" = "global",
): Promise<{
  playlists: CoursePlaylistRecord[];
  error: string | null;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { playlists: [], error: SANITIZED_MESSAGES.database };
  }

  try {
    let query = client
      .from("course_playlists")
      .select(
        "id, playlist_id, title, description, category, thumbnail_url, is_active, is_global, created_by, display_order, created_at",
      );

    if (scope === "global") {
      query = query.eq("is_global", true);
    }

    let { data, error } = await query
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error && error.message?.toLowerCase().includes("column")) {
      const fallback = await client
        .from("course_playlists")
        .select(
          "id, playlist_id, title, description, category, thumbnail_url, is_active, created_at",
        )
        .order("created_at", { ascending: false });
      data = fallback.data
        ? fallback.data.map((r) => ({
            ...r,
            is_global: true,
            created_by: null,
            display_order: 0,
          }))
        : null;
      error = fallback.error;
    }

    if (error) {
      return {
        playlists: [],
        error: getSanitizedErrorMessage(
          error,
          "Unable to load courses right now. Please retry.",
        ),
      };
    }

    return {
      playlists: (data ?? []).map((row) =>
        normalizePlaylistRow(row as Record<string, unknown>),
      ),
      error: null,
    };
  } catch (err) {
    return {
      playlists: [],
      error: getSanitizedErrorMessage(
        err,
        "Unable to load courses right now. Please retry.",
      ),
    };
  }
}

export async function adminAddPlaylist(input: {
  playlist_id: string;
  title: string;
  description?: string;
  category: string;
  thumbnail_url?: string;
  adminUserId?: string | null;
}): Promise<
  | { ok: true; playlist: CoursePlaylistRecord }
  | { ok: false; error: string }
> {
  const cleanId = parseYouTubePlaylistId(input.playlist_id);
  if (!cleanId) {
    return {
      ok: false,
      error: "Please enter a valid YouTube playlist URL or playlist ID (list=PL...).",
    };
  }

  const cleanTitle = input.title.trim();
  if (!cleanTitle) {
    return { ok: false, error: "Please enter a course title." };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: SANITIZED_MESSAGES.database };
  }

  const resolvedThumb = buildPlaylistThumbnailUrl(
    input.playlist_id,
    input.thumbnail_url,
  );

  try {
    let resolvedAdminId = input.adminUserId?.trim() || null;
    if (!resolvedAdminId) {
      const { data: userData } = await client.auth.getUser();
      resolvedAdminId = userData.user?.id ?? null;
    }

    const payload = {
      playlist_id: cleanId,
      title: cleanTitle,
      description:
        input.description?.trim() ||
        `Curated ${input.category.trim() || "Engineering"} playlist inside MyTube Zen Study Console.`,
      category: input.category.trim() || "Web Development",
      thumbnail_url: resolvedThumb,
      is_active: true,
      is_global: true,
      created_by: resolvedAdminId,
    };

    const { data, error } = await client
      .from("course_playlists")
      .insert(payload)
      .select()
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Unable to add playlist right now. Please try again.",
        ),
      };
    }

    return {
      ok: true,
      playlist: normalizePlaylistRow(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to add playlist right now. Please try again.",
      ),
    };
  }
}

export async function savePersonalPlaylistToSupabase(input: {
  playlist_id: string;
  title: string;
  description?: string;
  category: string;
  thumbnail_url?: string;
  userId: string;
}): Promise<
  | { ok: true; playlist: CoursePlaylistRecord }
  | { ok: false; error: string }
> {
  const cleanId = parseYouTubePlaylistId(input.playlist_id);
  if (!cleanId) {
    return { ok: false, error: "Invalid playlist ID." };
  }

  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: SANITIZED_MESSAGES.database };
  }

  try {
    const { data, error } = await client
      .from("course_playlists")
      .insert({
        playlist_id: cleanId,
        title: input.title.trim(),
        description: input.description?.trim() || "",
        category: input.category.trim() || "Web Development",
        thumbnail_url: buildPlaylistThumbnailUrl(
          input.playlist_id,
          input.thumbnail_url,
        ),
        is_active: true,
        is_global: false,
        created_by: input.userId,
      })
      .select()
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Saved locally. Cloud sync will retry later.",
        ),
      };
    }

    return {
      ok: true,
      playlist: normalizePlaylistRow(data as Record<string, unknown>),
    };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Saved locally. Cloud sync will retry later.",
      ),
    };
  }
}

export async function deletePersonalPlaylistFromSupabase(
  recordId: string,
  userId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: SANITIZED_MESSAGES.database };
  }

  try {
    const { error } = await client
      .from("course_playlists")
      .delete()
      .eq("id", recordId)
      .eq("created_by", userId)
      .eq("is_global", false);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Unable to remove playlist right now. Please try again.",
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to remove playlist right now. Please try again.",
      ),
    };
  }
}

export async function adminUpdatePlaylist(
  id: string,
  updates: Partial<
    Pick<
      CoursePlaylistRecord,
      | "title"
      | "description"
      | "category"
      | "thumbnail_url"
      | "is_active"
      | "display_order"
    >
  >,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: SANITIZED_MESSAGES.database };
  }

  try {
    const { error } = await client
      .from("course_playlists")
      .update(updates)
      .eq("id", id);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Unable to update playlist right now. Please try again.",
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to update playlist right now. Please try again.",
      ),
    };
  }
}

export async function adminDeletePlaylist(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: SANITIZED_MESSAGES.database };
  }

  try {
    const { error } = await client
      .from("course_playlists")
      .delete()
      .eq("id", id);

    if (error) {
      return {
        ok: false,
        error: getSanitizedErrorMessage(
          error,
          "Unable to delete playlist right now. Please try again.",
        ),
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: getSanitizedErrorMessage(
        err,
        "Unable to delete playlist right now. Please try again.",
      ),
    };
  }
}

export async function hydratePlaylistItems(
  playlistId: string,
): Promise<FetchedPlaylistItem[] | null> {
  const cached = loadCachedPlaylistItems(playlistId);
  if (cached) return cached;

  try {
    const res = await fetchYouTubePlaylist(playlistId);
    if (res.ok && res.data.items.length > 0) {
      saveCachedPlaylistItems(playlistId, res.data.items);
      return res.data.items;
    }
  } catch {
    // Graceful fallback to playlist-level embed
  }
  return null;
}

export function playlistRecordToCourse(
  record: CoursePlaylistRecord,
  cachedItems?: FetchedPlaylistItem[] | null,
): Course {
  const courseId = `pl-${record.id}`;
  const trackId = mapCategoryToTrackId(record.category);
  const items = cachedItems ?? loadCachedPlaylistItems(record.playlist_id);

  let lectures: Lecture[];
  if (items && items.length > 0) {
    lectures = items.map((item, idx) => {
      const duration = item.durationSeconds > 0 ? item.durationSeconds : 1800;
      const estimatedSizeMb = Math.max(45, Math.round((duration / 60) * 4.2));
      return {
        id: `${courseId}-lec-${idx + 1}`,
        courseId,
        index: idx + 1,
        title: item.title,
        summary: `Curated lecture by ${item.instructor || "MyTube Track"}.`,
        youtubeId: item.youtubeId,
        durationSeconds: duration,
        estimatedSizeMb,
        keyConcepts: [record.category, item.instructor || "Curated Track"],
        chapters: [
          {
            id: `ch-${idx + 1}-1`,
            title: "Lecture Start",
            startSeconds: 0,
          },
        ],
      };
    });
  } else {
    lectures = [
      {
        id: `${courseId}-lec-1`,
        courseId,
        index: 1,
        title: `${record.title} — Full Playlist`,
        summary:
          record.description ||
          "Stream the complete curated YouTube playlist directly inside the focused Study Room.",
        youtubeId: "",
        playlistId: record.playlist_id,
        durationSeconds: 3600,
        estimatedSizeMb: 180,
        keyConcepts: [record.category, "YouTube Playlist"],
        chapters: [
          {
            id: "ch-1-1",
            title: "Playlist Start",
            startSeconds: 0,
          },
        ],
      },
    ];
  }

  const totalSeconds = lectures.reduce((sum, l) => sum + l.durationSeconds, 0);
  const totalHours = Number(Math.max(0.5, totalSeconds / 3600).toFixed(1));

  return {
    id: courseId,
    trackId,
    title: record.title,
    instructor: record.is_global ? "Curated Course" : "My Playlist",
    level: "Intermediate",
    prerequisites: [record.category],
    description:
      record.description ||
      `Focused ${record.category} playlist curated for distraction-free study.`,
    outcomes: [
      "Master core track concepts sequentially without distractions",
      "Practice live alongside the video in the built-in Code Lab",
    ],
    totalHours,
    lectures,
    isCustom: true,
    isAdminManaged: record.is_global,
    isGlobal: record.is_global,
    createdBy: record.created_by,
    dbPlaylistRecordId: record.id,
    categoryLabel: record.category,
    sourcePlaylistId: record.playlist_id,
    thumbnailUrl: record.thumbnail_url ?? undefined,
    importedAt: Date.parse(record.created_at) || Date.now(),
  };
}
