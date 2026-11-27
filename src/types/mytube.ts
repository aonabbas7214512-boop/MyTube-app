export type TrackId =
  | "fullstack-web"
  | "artificial-intelligence"
  | "embodied-ai"
  | "systems-dsa";

export type PlaybackSpeed = 1 | 1.25 | 1.5 | 2;

export type LectureProgressStatus = "not_started" | "in_progress" | "completed";

export type DownloadStatus = "idle" | "queued" | "downloading" | "downloaded" | "error";

export interface ChapterMarker {
  id: string;
  title: string;
  startSeconds: number;
}

export interface Lecture {
  id: string;
  courseId: string;
  index: number;
  title: string;
  summary: string;
  youtubeId: string;
  durationSeconds: number;
  estimatedSizeMb: number;
  chapters: ChapterMarker[];
  keyConcepts: string[];
}

export interface Course {
  id: string;
  trackId: TrackId;
  title: string;
  instructor: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  prerequisites: string[];
  description: string;
  outcomes: string[];
  totalHours: number;
  lectures: Lecture[];
  isCustom?: boolean;
  sourcePlaylistId?: string;
  thumbnailUrl?: string;
  importedAt?: number;
}

export interface TechTrack {
  id: TrackId;
  code: string;
  title: string;
  shortTitle: string;
  tagline: string;
  accentHex: string;
  topics: string[];
  badgeId: string;
}

export interface WatchProgressRecord {
  lectureId: string;
  courseId: string;
  positionSeconds: number;
  durationSeconds: number;
  status: LectureProgressStatus;
  lastWatchedAt: number;
}

export interface NoteRecord {
  lectureId: string;
  courseId: string;
  markdown: string;
  updatedAt: number;
}

export interface OfflineVaultRecord {
  lectureId: string;
  courseId: string;
  trackId: TrackId;
  title: string;
  youtubeId: string;
  durationSeconds: number;
  status: DownloadStatus;
  progressPercent: number;
  sizeBytes: number;
  storageBackend: "capacitor-filesystem" | "indexeddb";
  nativePath?: string;
  downloadedAt?: number;
  cachedPayload?: string;
}

export interface StudyTelemetry {
  totalStudySeconds: number;
  sessionsCompleted: number;
  streakDays: number;
  lastActiveDate: string;
  trackSeconds: Record<TrackId, number>;
}

export interface MilestoneBadge {
  id: string;
  title: string;
  subtitle: string;
  trackIds: TrackId[];
  requiredLectures: number;
  requiredHours: number;
  accentHex: string;
}

export interface UserPreferences {
  playbackSpeed: PlaybackSpeed;
  autoNext: boolean;
  minimalPlayerMode: boolean;
  deepWorkDefault: boolean;
  activeTrackFilter: TrackId | "all";
}

export interface AuthUser {
  uid: string;
  name: string;
  email: string;
  avatar?: string;
  provider: "google";
  signedInAt: number;
}
