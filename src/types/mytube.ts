export type TrackId =
  | "web-dev"
  | "backend-systems"
  | "ai-llms"
  | "dsa-cs"
  | "mobile-eng"
  | "cloud-devops"
  | "database-systems"
  | "robotics-ai";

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
  playlistId?: string;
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
  isAdminManaged?: boolean;
  isGlobal?: boolean;
  createdBy?: string | null;
  dbPlaylistRecordId?: string;
  categoryLabel?: string;
  sourcePlaylistId?: string;
  thumbnailUrl?: string;
  importedAt?: number;
}

export interface CoursePlaylistRecord {
  id: string;
  playlist_id: string;
  title: string;
  description: string;
  category: string;
  thumbnail_url: string | null;
  is_active: boolean;
  is_global: boolean;
  created_by: string | null;
  display_order: number;
  created_at: string;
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

export interface UserProfile {
  id: string;
  email: string;
  is_pro: boolean;
  is_admin?: boolean;
  pro_expires_at?: string | null;
  daily_run_count: number;
  last_run_date: string;
  created_at?: string;
}

export interface ProVerificationRecord {
  trid: string;
  screenshotUrl?: string;
  submittedAt: number;
  status: "pending";
  email?: string;
}

export type PaymentRequestStatus = "pending" | "approved" | "rejected";

export interface PaymentRequestRecord {
  id: string;
  user_id: string | null;
  user_email: string;
  trid: string;
  screenshot_url: string;
  status: PaymentRequestStatus;
  amount: number;
  admin_note?: string | null;
  created_at: string;
  reviewed_at?: string | null;
}
