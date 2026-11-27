import type { Course, Lecture, TrackId } from "@/types/mytube";

export interface FetchedPlaylistItem {
  youtubeId: string;
  title: string;
  instructor: string;
  durationSeconds: number;
}

export interface FetchedPlaylistData {
  playlistId: string;
  title: string;
  instructor: string;
  thumbnailUrl?: string;
  source: "youtube-v3" | "piped" | "invidious";
  items: FetchedPlaylistItem[];
}

export type PlaylistFetchResult =
  | { ok: true; data: FetchedPlaylistData }
  | { ok: false; error: string };

const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://api.piped.private.coffee",
];

const INVIDIOUS_INSTANCES = [
  "https://inv.nadeko.net",
  "https://yewtu.be",
  "https://invidious.nerdvpn.de",
];

/**
 * Extracts a YouTube playlist ID from standard URLs (`list=PL...`) or raw playlist IDs.
 */
export function extractPlaylistId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  try {
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes("youtube.com") || trimmed.includes("youtu.be")
        ? `https://${trimmed}`
        : null;

    if (withProto) {
      const url = new URL(withProto);
      const listParam = url.searchParams.get("list");
      if (listParam && /^[a-zA-Z0-9_-]{10,}$/.test(listParam)) {
        return listParam;
      }
    }
  } catch {
    // Fall through to regex/raw checks
  }

  const listMatch = trimmed.match(/[?&]list=([a-zA-Z0-9_-]{10,})/);
  if (listMatch?.[1]) {
    return listMatch[1];
  }

  if (/^(PL|UU|FL|RD|OLAK5uy_)[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    return trimmed;
  }

  if (/^[a-zA-Z0-9_-]{12,}$/.test(trimmed) && !trimmed.includes("/")) {
    return trimmed;
  }

  return null;
}

/**
 * Extracts an 11-char YouTube video ID from URLs (`watch?v=`, `youtu.be/`, `embed/`, etc.) or raw IDs.
 */
export function extractVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);

    if (url.hostname.includes("youtu.be")) {
      const candidate = url.pathname.split("/").filter(Boolean)[0];
      if (candidate && /^[a-zA-Z0-9_-]{11}$/.test(candidate)) return candidate;
    }

    const vParam = url.searchParams.get("v");
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const pathMatch = url.pathname.match(/\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/);
    if (pathMatch?.[1]) return pathMatch[1];
  } catch {
    // Fallback regex
  }

  const match = trimmed.match(/(?:v=|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
  return match?.[1] ?? null;
}

export function parseManualVideoEntries(
  rawText: string,
): Array<{ youtubeId: string; customTitle?: string }> {
  const lines = rawText
    .split(/[\r\n,]+/)
    .map((line) => line.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const results: Array<{ youtubeId: string; customTitle?: string }> = [];

  for (const line of lines) {
    const [urlPart, ...titleParts] = line.split("|");
    const videoId = extractVideoId(urlPart ?? "");
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);
    const customTitle = titleParts.join("|").trim();
    results.push({
      youtubeId: videoId,
      customTitle: customTitle || undefined,
    });
  }

  return results;
}

function parseIso8601Duration(iso: string): number {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 1800;
  const hrs = Number.parseInt(match[1] ?? "0", 10);
  const mins = Number.parseInt(match[2] ?? "0", 10);
  const secs = Number.parseInt(match[3] ?? "0", 10);
  const total = hrs * 3600 + mins * 60 + secs;
  return total > 0 ? total : 1800;
}

async function fetchViaYouTubeV3(
  playlistId: string,
  apiKey: string,
): Promise<FetchedPlaylistData | null> {
  const metaUrl = new URL("https://www.googleapis.com/youtube/v3/playlists");
  metaUrl.searchParams.set("part", "snippet");
  metaUrl.searchParams.set("id", playlistId);
  metaUrl.searchParams.set("key", apiKey);

  const metaRes = await fetch(metaUrl.toString(), {
    signal: AbortSignal.timeout(6000),
  });
  if (!metaRes.ok) return null;
  const metaJson = (await metaRes.json()) as {
    items?: Array<{
      snippet?: {
        title?: string;
        channelTitle?: string;
        thumbnails?: {
          high?: { url?: string };
          medium?: { url?: string };
          default?: { url?: string };
        };
      };
    }>;
  };
  const playlistSnippet = metaJson.items?.[0]?.snippet;
  if (!playlistSnippet) return null;

  const itemsUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  itemsUrl.searchParams.set("part", "snippet,contentDetails");
  itemsUrl.searchParams.set("maxResults", "50");
  itemsUrl.searchParams.set("playlistId", playlistId);
  itemsUrl.searchParams.set("key", apiKey);

  const itemsRes = await fetch(itemsUrl.toString(), {
    signal: AbortSignal.timeout(6000),
  });
  if (!itemsRes.ok) return null;
  const itemsJson = (await itemsRes.json()) as {
    items?: Array<{
      snippet?: {
        title?: string;
        videoOwnerChannelTitle?: string;
        channelTitle?: string;
      };
      contentDetails?: { videoId?: string };
    }>;
  };

  const rawItems = (itemsJson.items ?? []).filter(
    (it) =>
      it.contentDetails?.videoId &&
      it.snippet?.title !== "Deleted video" &&
      it.snippet?.title !== "Private video",
  );
  if (rawItems.length === 0) return null;

  const ids = rawItems
    .map((it) => it.contentDetails?.videoId)
    .filter((id): id is string => Boolean(id));

  const durationsMap = new Map<string, number>();
  if (ids.length > 0) {
    const videosUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
    videosUrl.searchParams.set("part", "contentDetails");
    videosUrl.searchParams.set("id", ids.slice(0, 50).join(","));
    videosUrl.searchParams.set("key", apiKey);
    const durRes = await fetch(videosUrl.toString(), {
      signal: AbortSignal.timeout(6000),
    }).catch(() => null);
    if (durRes && durRes.ok) {
      const durJson = (await durRes.json()) as {
        items?: Array<{ id?: string; contentDetails?: { duration?: string } }>;
      };
      for (const vid of durJson.items ?? []) {
        if (vid.id && vid.contentDetails?.duration) {
          durationsMap.set(vid.id, parseIso8601Duration(vid.contentDetails.duration));
        }
      }
    }
  }

  return {
    playlistId,
    title: playlistSnippet.title ?? `Playlist ${playlistId}`,
    instructor: playlistSnippet.channelTitle ?? "YouTube Engineering",
    thumbnailUrl:
      playlistSnippet.thumbnails?.high?.url ??
      playlistSnippet.thumbnails?.medium?.url ??
      playlistSnippet.thumbnails?.default?.url,
    source: "youtube-v3",
    items: rawItems.map((it, idx) => {
      const vid = it.contentDetails?.videoId ?? "";
      return {
        youtubeId: vid,
        title: it.snippet?.title ?? `Lecture ${idx + 1}`,
        instructor:
          it.snippet?.videoOwnerChannelTitle ??
          it.snippet?.channelTitle ??
          playlistSnippet.channelTitle ??
          "Instructor",
        durationSeconds: durationsMap.get(vid) ?? 1800,
      };
    }),
  };
}

async function fetchViaPiped(playlistId: string): Promise<FetchedPlaylistData | null> {
  for (const base of PIPED_INSTANCES) {
    try {
      const res = await fetch(`${base}/playlists/${encodeURIComponent(playlistId)}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as {
        name?: string;
        uploader?: string;
        thumbnailUrl?: string;
        relatedStreams?: Array<{
          url?: string;
          title?: string;
          duration?: number;
          uploaderName?: string;
        }>;
      };
      const streams = json.relatedStreams ?? [];
      const items: FetchedPlaylistItem[] = [];
      for (const stream of streams) {
        const vid = extractVideoId(stream.url ?? "");
        if (!vid) continue;
        items.push({
          youtubeId: vid,
          title: stream.title ?? `Lecture ${items.length + 1}`,
          instructor: stream.uploaderName ?? json.uploader ?? "Instructor",
          durationSeconds:
            typeof stream.duration === "number" && stream.duration > 0
              ? stream.duration
              : 1800,
        });
      }
      if (items.length === 0) continue;
      return {
        playlistId,
        title: json.name ?? `Imported Playlist (${playlistId})`,
        instructor: json.uploader ?? "External Channel",
        thumbnailUrl: json.thumbnailUrl,
        source: "piped",
        items,
      };
    } catch {
      // Try next public Piped instance
    }
  }
  return null;
}

async function fetchViaInvidious(playlistId: string): Promise<FetchedPlaylistData | null> {
  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const res = await fetch(
        `${base}/api/v1/playlists/${encodeURIComponent(playlistId)}`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (!res.ok) continue;
      const json = (await res.json()) as {
        title?: string;
        author?: string;
        playlistThumbnail?: string;
        videos?: Array<{
          videoId?: string;
          title?: string;
          lengthSeconds?: number;
          author?: string;
        }>;
      };
      const videos = json.videos ?? [];
      const items: FetchedPlaylistItem[] = [];
      for (const vid of videos) {
        if (!vid.videoId || !/^[a-zA-Z0-9_-]{11}$/.test(vid.videoId)) continue;
        items.push({
          youtubeId: vid.videoId,
          title: vid.title ?? `Lecture ${items.length + 1}`,
          instructor: vid.author ?? json.author ?? "Instructor",
          durationSeconds:
            typeof vid.lengthSeconds === "number" && vid.lengthSeconds > 0
              ? vid.lengthSeconds
              : 1800,
        });
      }
      if (items.length === 0) continue;
      return {
        playlistId,
        title: json.title ?? `Imported Playlist (${playlistId})`,
        instructor: json.author ?? "External Channel",
        thumbnailUrl: json.playlistThumbnail,
        source: "invidious",
        items,
      };
    } catch {
      // Try next Invidious instance
    }
  }
  return null;
}

/**
 * Fetches YouTube playlist metadata & items via YouTube Data API v3 (if key provided)
 * or open Piped / Invidious public instances.
 */
export async function fetchYouTubePlaylist(
  playlistId: string,
  optionalApiKey?: string,
): Promise<PlaylistFetchResult> {
  const envKey = process.env.NEXT_PUBLIC_YOUTUBE_API_KEY;
  const apiKey = optionalApiKey?.trim() || envKey?.trim();

  if (apiKey) {
    try {
      const v3Data = await fetchViaYouTubeV3(playlistId, apiKey);
      if (v3Data) {
        return { ok: true, data: v3Data };
      }
    } catch {
      // Fall through to open instances
    }
  }

  const pipedData = await fetchViaPiped(playlistId);
  if (pipedData) {
    return { ok: true, data: pipedData };
  }

  const invidiousData = await fetchViaInvidious(playlistId);
  if (invidiousData) {
    return { ok: true, data: invidiousData };
  }

  return {
    ok: false,
    error:
      "Unable to reach YouTube v3 or open Piped/Invidious mirrors from this network. Use Manual Quick-Add below or supply a YouTube Data API v3 key.",
  };
}

export function buildCustomCourse(params: {
  title: string;
  instructor: string;
  trackId: TrackId;
  sourcePlaylistId?: string;
  thumbnailUrl?: string;
  description?: string;
  items: FetchedPlaylistItem[];
}): Course {
  const timestamp = Date.now();
  const slug = params.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  const courseId = `custom-${slug || "playlist"}-${timestamp.toString(36)}`;

  const lectures: Lecture[] = params.items.map((item, idx) => {
    const duration = item.durationSeconds > 0 ? item.durationSeconds : 1800;
    const estimatedSizeMb = Math.max(45, Math.round((duration / 60) * 4.2));
    return {
      id: `${courseId}-lec-${idx + 1}`,
      courseId,
      index: idx + 1,
      title: item.title,
      summary: `Imported engineering lecture by ${item.instructor || params.instructor}.`,
      youtubeId: item.youtubeId,
      durationSeconds: duration,
      estimatedSizeMb,
      keyConcepts: ["Imported Lecture", params.instructor || "Self-Paced"],
      chapters: [
        {
          id: `ch-${idx + 1}-1`,
          title: "Lecture Start",
          startSeconds: 0,
        },
      ],
    };
  });

  const totalSeconds = lectures.reduce((sum, l) => sum + l.durationSeconds, 0);
  const totalHours = Number(Math.max(0.2, totalSeconds / 3600).toFixed(1));

  return {
    id: courseId,
    trackId: params.trackId,
    title: params.title.trim(),
    instructor: params.instructor.trim() || "Custom Instructor",
    level: "Intermediate",
    prerequisites: ["Custom Playlist"],
    description:
      params.description?.trim() ||
      `Imported zero-distraction playlist (${lectures.length} lectures) curated for focused engineering study.`,
    outcomes: [
      "Complete sequential playlist inside Zen Study Console",
      "Capture timestamped Markdown engineering notes",
    ],
    totalHours,
    lectures,
    isCustom: true,
    sourcePlaylistId: params.sourcePlaylistId,
    thumbnailUrl: params.thumbnailUrl,
    importedAt: timestamp,
  };
}
