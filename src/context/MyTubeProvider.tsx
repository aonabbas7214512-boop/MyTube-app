"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { COURSES, MILESTONE_BADGES } from "@/data/curriculum";
import {
  detectPlatform,
  getNativeNetworkStatus,
  subscribeNetworkChanges,
  type PlatformStatus,
} from "@/lib/capacitor/nativeBridge";
import {
  deleteOfflineLecture,
  enqueueLectureDownload,
} from "@/lib/downloads/downloadManager";
import {
  DEFAULT_TELEMETRY,
  estimateBrowserStorageQuota,
  getAllCustomCourses,
  getAllNotes,
  getAllVaultItems,
  getAllWatchProgress,
  getTelemetry,
  removeCustomCourse,
  saveCustomCourse,
  saveNoteRecord,
  saveTelemetry,
  saveWatchProgress,
} from "@/lib/storage/indexedDb";
import {
  DEFAULT_PREFERENCES,
  loadLocalPreferences,
  saveLocalPreferences,
} from "@/lib/storage/localPrefs";
import {
  getSupabaseSessionAuthUser,
  loadStoredAuthUser,
  saveStoredAuthUser,
  signInWithGoogleClient,
  signOutGoogleClient,
} from "@/lib/auth/googleAuth";
import {
  ADMIN_EMAIL,
  FREE_DAILY_RUN_LIMIT,
  expireUserProInDatabase,
  getSupabaseClient,
  getTodayDateString,
  incrementGuestQuotaState,
  incrementUserProfileRun,
  isProExpired,
  loadGuestQuotaState,
  loadPendingProTrid,
  mapSupabaseUserToAuthUser,
  submitProPaymentWithReceipt,
  syncUserProfile,
  type ProPlanKey,
  type SubmitPaymentOutcome,
} from "@/lib/supabase/client";
import {
  deletePersonalPlaylistFromSupabase,
  fetchUserFeedPlaylists,
  hydratePlaylistItems,
  loadCachedPlaylistItems,
  playlistRecordToCourse,
  savePersonalPlaylistToSupabase,
} from "@/lib/supabase/courses";
import type {
  AuthUser,
  Course,
  Lecture,
  LectureProgressStatus,
  MilestoneBadge,
  NoteRecord,
  OfflineVaultRecord,
  ProVerificationRecord,
  StudyTelemetry,
  TrackId,
  UserPreferences,
  UserProfile,
  WatchProgressRecord,
} from "@/types/mytube";

export interface CourseProgressSummary {
  completedCount: number;
  inProgressCount: number;
  totalCount: number;
  percent: number;
  resumeLectureId: string;
}

export interface BadgeProgressSummary {
  badge: MilestoneBadge;
  unlocked: boolean;
  completedLectures: number;
  hoursLogged: number;
  progressPercent: number;
}

interface MyTubeContextValue {
  hydrated: boolean;
  user: AuthUser | null;
  userProfile: UserProfile | null;
  isPro: boolean;
  isAdmin: boolean;
  dailyRunsUsed: number;
  dailyRunsLimit: number;
  runsRemaining: number;
  pendingTrid: ProVerificationRecord | null;
  proModalOpen: boolean;
  setProModalOpen: (open: boolean) => void;
  systemNotice: string | null;
  setSystemNotice: (msg: string | null) => void;
  refreshUserProfile: () => Promise<void>;
  consumeCodeRun: () => Promise<boolean>;
  submitProPayment: (params: {
    trid: string;
    file: File;
    emailOverride?: string;
    plan?: ProPlanKey;
  }) => Promise<SubmitPaymentOutcome>;
  isAuthLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  preferences: UserPreferences;
  customCourses: Course[];
  globalCourses: Course[];
  personalCourses: Course[];
  allCourses: Course[];
  refreshDynamicCourses: () => Promise<void>;
  importModalOpen: boolean;
  setImportModalOpen: (open: boolean) => void;
  addCustomCourse: (course: Course) => Promise<void>;
  deleteCustomCourse: (courseId: string) => Promise<void>;
  findCourseById: (courseId: string) => Course | undefined;
  watchProgress: Record<string, WatchProgressRecord>;
  notes: Record<string, NoteRecord>;
  vault: Record<string, OfflineVaultRecord>;
  telemetry: StudyTelemetry;
  platformStatus: PlatformStatus;
  storageQuota: { usageBytes: number; quotaBytes: number };
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  updateWatchProgress: (
    courseId: string,
    lectureId: string,
    positionSeconds: number,
    durationSeconds: number,
    statusOverride?: LectureProgressStatus,
  ) => void;
  toggleLectureCompleted: (
    courseId: string,
    lectureId: string,
    durationSeconds: number,
  ) => void;
  saveLectureNote: (courseId: string, lectureId: string, markdown: string) => void;
  queueOfflineDownload: (lecture: Lecture, trackId: TrackId) => Promise<void>;
  queueCourseOffline: (course: Course) => Promise<void>;
  removeOfflineDownload: (lectureId: string) => Promise<void>;
  recordStudySeconds: (trackId: TrackId, deltaSeconds: number) => void;
  getCourseProgress: (courseId: string) => CourseProgressSummary;
  badgeSummaries: BadgeProgressSummary[];
  completedCoursesCount: number;
  totalOfflineBytes: number;
}

const MyTubeContext = createContext<MyTubeContextValue | null>(null);

const INITIAL_PLATFORM_STATUS: PlatformStatus = {
  isNative: false,
  platform: "web",
  connected: true,
  connectionType: "unknown",
  storageBackend: "indexeddb",
};

export function MyTubeProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [guestRunCount, setGuestRunCount] = useState(0);
  const [pendingTrid, setPendingTrid] = useState<ProVerificationRecord | null>(null);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [dynamicGlobalCourses, setDynamicGlobalCourses] = useState<Course[]>([]);
  const [dynamicPersonalCourses, setDynamicPersonalCourses] = useState<Course[]>([]);
  const [customCourses, setCustomCourses] = useState<Course[]>([]);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [watchProgress, setWatchProgress] = useState<Record<string, WatchProgressRecord>>({});
  const [notes, setNotes] = useState<Record<string, NoteRecord>>({});
  const [vault, setVault] = useState<Record<string, OfflineVaultRecord>>({});
  const [telemetry, setTelemetry] = useState<StudyTelemetry>(DEFAULT_TELEMETRY);
  const [platformStatus, setPlatformStatus] = useState<PlatformStatus>(INITIAL_PLATFORM_STATUS);
  const [storageQuota, setStorageQuota] = useState({
    usageBytes: 0,
    quotaBytes: 512 * 1024 * 1024,
  });

  const telemetryRef = useRef<StudyTelemetry>(DEFAULT_TELEMETRY);
  const vaultRef = useRef<Record<string, OfflineVaultRecord>>({});
  const userRef = useRef<AuthUser | null>(null);
  const userProfileRef = useRef<UserProfile | null>(null);

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    vaultRef.current = vault;
  }, [vault]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    userProfileRef.current = userProfile;
  }, [userProfile]);

  useEffect(() => {
    let active = true;
    let unsubNetwork: (() => void) | undefined;
    let unsubAuth: (() => void) | undefined;

    async function bootstrap() {
      const prefs = loadLocalPreferences();
      const [
        progressList,
        notesList,
        vaultList,
        customCoursesList,
        telemetryData,
        quota,
        netStatus,
        sessionUser,
        storedUser,
      ] = await Promise.all([
        getAllWatchProgress(),
        getAllNotes(),
        getAllVaultItems(),
        getAllCustomCourses(),
        getTelemetry(),
        estimateBrowserStorageQuota(),
        getNativeNetworkStatus(),
        getSupabaseSessionAuthUser(),
        loadStoredAuthUser(),
      ]);

      if (!active) return;

      const supabase = getSupabaseClient();
      const initialUser = sessionUser ?? (supabase ? null : storedUser);
      const initialGuestQuota = loadGuestQuotaState();
      const initialPendingTrid = loadPendingProTrid(initialUser?.uid);
      const [initialProfile, feedPlaylists] = await Promise.all([
        initialUser ? syncUserProfile(initialUser) : Promise.resolve(null),
        fetchUserFeedPlaylists(initialUser?.uid ?? null).catch(() => ({
          globalPlaylists: [],
          personalPlaylists: [],
        })),
      ]);

      if (!active) return;

      const progressMap: Record<string, WatchProgressRecord> = {};
      for (const item of progressList) {
        progressMap[item.lectureId] = item;
      }

      const notesMap: Record<string, NoteRecord> = {};
      for (const item of notesList) {
        notesMap[item.lectureId] = item;
      }

      const vaultMap: Record<string, OfflineVaultRecord> = {};
      for (const item of vaultList) {
        // Reset interrupted downloads to queued/idle gracefully on reload
        if (item.status === "downloading" || item.status === "queued") {
          vaultMap[item.lectureId] = { ...item, status: "idle", progressPercent: 0 };
        } else {
          vaultMap[item.lectureId] = item;
        }
      }

      const platform = detectPlatform();
      const todayKey = new Date().toISOString().slice(0, 10);
      const updatedTelemetry: StudyTelemetry = {
        ...telemetryData,
        lastActiveDate: telemetryData.lastActiveDate || todayKey,
      };

      const legacyTrackMap: Record<string, TrackId> = {
        "fullstack-web": "web-dev",
        "artificial-intelligence": "ai-llms",
        "embodied-ai": "robotics-ai",
        "systems-dsa": "dsa-cs",
      };
      const normalizedCustomCourses = customCoursesList.map((course) => {
        const mapped = legacyTrackMap[course.trackId as string];
        return mapped ? { ...course, trackId: mapped } : course;
      });

      const mappedGlobal = feedPlaylists.globalPlaylists.map((rec) =>
        playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
      );
      const mappedPersonal = feedPlaylists.personalPlaylists.map((rec) =>
        playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
      );

      setPreferences(prefs);
      setUser(initialUser);
      setUserProfile(initialProfile);
      setGuestRunCount(initialGuestQuota.count);
      setPendingTrid(initialPendingTrid);
      setDynamicGlobalCourses(mappedGlobal);
      setDynamicPersonalCourses(mappedPersonal);
      setCustomCourses(
        [...normalizedCustomCourses].sort(
          (a, b) => (b.importedAt ?? 0) - (a.importedAt ?? 0),
        ),
      );
      setWatchProgress(progressMap);
      setNotes(notesMap);
      setVault(vaultMap);
      setTelemetry(updatedTelemetry);
      setStorageQuota(quota);
      setPlatformStatus({
        isNative: platform.isNative,
        platform: platform.platform,
        connected: netStatus.connected,
        connectionType: netStatus.connectionType,
        storageBackend: platform.isNative ? "capacitor-filesystem" : "indexeddb",
      });
      setHydrated(true);

      // Background-hydrate dynamic playlist lesson lists when online
      const allDynamicRecords = [
        ...feedPlaylists.globalPlaylists,
        ...feedPlaylists.personalPlaylists,
      ];
      if (allDynamicRecords.length > 0 && netStatus.connected) {
        void (async () => {
          for (const rec of allDynamicRecords) {
            if (!active) return;
            if (loadCachedPlaylistItems(rec.playlist_id)) continue;
            const items = await hydratePlaylistItems(rec.playlist_id);
            if (!active || !items || items.length === 0) continue;
            const updatedCourse = playlistRecordToCourse(rec, items);
            if (rec.is_global) {
              setDynamicGlobalCourses((prev) =>
                prev.map((c) => (c.id === updatedCourse.id ? updatedCourse : c)),
              );
            } else {
              setDynamicPersonalCourses((prev) =>
                prev.map((c) => (c.id === updatedCourse.id ? updatedCourse : c)),
              );
            }
          }
        })();
      }

      if (supabase) {
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!active) return;
          if (session?.user) {
            const nextUser = mapSupabaseUserToAuthUser(session.user);
            setUser(nextUser);
            setPendingTrid(loadPendingProTrid(nextUser.uid));
            void saveStoredAuthUser(nextUser);
            void syncUserProfile(nextUser).then((profile) => {
              if (!active) return;
              setUserProfile(profile);
            });
            void fetchUserFeedPlaylists(nextUser.uid).then((feed) => {
              if (!active) return;
              setDynamicGlobalCourses(
                feed.globalPlaylists.map((rec) =>
                  playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
                ),
              );
              setDynamicPersonalCourses(
                feed.personalPlaylists.map((rec) =>
                  playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
                ),
              );
            });
          } else {
            setUser(null);
            setUserProfile(null);
            setGuestRunCount(loadGuestQuotaState().count);
            setPendingTrid(loadPendingProTrid());
            setDynamicPersonalCourses([]);
            void saveStoredAuthUser(null);
            void fetchUserFeedPlaylists(null).then((feed) => {
              if (!active) return;
              setDynamicGlobalCourses(
                feed.globalPlaylists.map((rec) =>
                  playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
                ),
              );
            });
          }
        });
        unsubAuth = () => subscription.unsubscribe();
      }

      unsubNetwork = await subscribeNetworkChanges((status) => {
        if (!active) return;
        setPlatformStatus((prev) => ({
          ...prev,
          connected: status.connected,
          connectionType: status.connectionType,
        }));
      });
    }

    void bootstrap();

    return () => {
      active = false;
      if (unsubAuth) unsubAuth();
      if (unsubNetwork) unsubNetwork();
    };
  }, []);

  // Realtime + focus subscription so admin Pro approvals unlock immediately
  useEffect(() => {
    if (!user?.uid) return;
    const supabase = getSupabaseClient();
    const uid = user.uid;
    let active = true;

    const handleSync = () => {
      const latestUser = userRef.current;
      if (!latestUser) return;
      void syncUserProfile(latestUser).then((profile) => {
        if (!active) return;
        userProfileRef.current = profile;
        setUserProfile(profile);
        if (profile.is_pro && !isProExpired(profile)) {
          setPendingTrid(null);
        }
      });
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        handleSync();
      }
    };

    window.addEventListener("focus", handleSync);
    document.addEventListener("visibilitychange", handleVisibility);

    let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
    if (supabase) {
      channel = supabase
        .channel(`user-pro-sync:${uid}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${uid}`,
          },
          handleSync,
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "payment_requests",
          },
          handleSync,
        )
        .subscribe();
    }

    return () => {
      active = false;
      window.removeEventListener("focus", handleSync);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user?.uid]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      saveLocalPreferences(next);
      return next;
    });
  }, []);

  const updateWatchProgress = useCallback(
    (
      courseId: string,
      lectureId: string,
      positionSeconds: number,
      durationSeconds: number,
      statusOverride?: LectureProgressStatus,
    ) => {
      setWatchProgress((prev) => {
        const existing = prev[lectureId];
        const completionRatio = durationSeconds > 0 ? positionSeconds / durationSeconds : 0;
        let nextStatus: LectureProgressStatus = existing?.status ?? "in_progress";
        if (statusOverride) {
          nextStatus = statusOverride;
        } else if (existing?.status === "completed") {
          nextStatus = "completed";
        } else if (completionRatio >= 0.9) {
          nextStatus = "completed";
        } else if (positionSeconds > 0) {
          nextStatus = "in_progress";
        }

        const record: WatchProgressRecord = {
          lectureId,
          courseId,
          positionSeconds: Math.max(0, Math.floor(positionSeconds)),
          durationSeconds,
          status: nextStatus,
          lastWatchedAt: Date.now(),
        };
        void saveWatchProgress(record);
        return {
          ...prev,
          [lectureId]: record,
        };
      });
    },
    [],
  );

  const toggleLectureCompleted = useCallback(
    (courseId: string, lectureId: string, durationSeconds: number) => {
      setWatchProgress((prev) => {
        const existing = prev[lectureId];
        const isCompleted = existing?.status === "completed";
        const nextStatus: LectureProgressStatus = isCompleted ? "in_progress" : "completed";
        const record: WatchProgressRecord = {
          lectureId,
          courseId,
          positionSeconds: isCompleted ? existing?.positionSeconds ?? 0 : durationSeconds,
          durationSeconds,
          status: nextStatus,
          lastWatchedAt: Date.now(),
        };
        void saveWatchProgress(record);
        return {
          ...prev,
          [lectureId]: record,
        };
      });
    },
    [],
  );

  const saveLectureNote = useCallback(
    (courseId: string, lectureId: string, markdown: string) => {
      const record: NoteRecord = {
        lectureId,
        courseId,
        markdown,
        updatedAt: Date.now(),
      };
      setNotes((prev) => ({
        ...prev,
        [lectureId]: record,
      }));
      void saveNoteRecord(record);
    },
    [],
  );

  const queueOfflineDownload = useCallback(
    async (lecture: Lecture, trackId: TrackId) => {
      await enqueueLectureDownload(lecture, trackId, vaultRef.current, (updated) => {
        setVault((prev) => ({
          ...prev,
          [updated.lectureId]: updated,
        }));
      });
    },
    [],
  );

  const queueCourseOffline = useCallback(
    async (course: Course) => {
      for (const lecture of course.lectures) {
        await queueOfflineDownload(lecture, course.trackId);
      }
    },
    [queueOfflineDownload],
  );

  const removeOfflineDownload = useCallback(async (lectureId: string) => {
    await deleteOfflineLecture(lectureId);
    setVault((prev) => {
      const copy = { ...prev };
      delete copy[lectureId];
      return copy;
    });
  }, []);

  const recordStudySeconds = useCallback((trackId: TrackId, deltaSeconds: number) => {
    if (deltaSeconds <= 0) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const current = telemetryRef.current;

    let streakDays = current.streakDays || 1;
    if (current.lastActiveDate && current.lastActiveDate !== todayKey) {
      const prevDate = new Date(current.lastActiveDate);
      const currDate = new Date(todayKey);
      const diffDays = Math.round(
        (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24),
      );
      if (diffDays === 1) {
        streakDays += 1;
      } else if (diffDays > 1) {
        streakDays = 1;
      }
    }

    const updated: StudyTelemetry = {
      totalStudySeconds: current.totalStudySeconds + deltaSeconds,
      sessionsCompleted: current.sessionsCompleted,
      streakDays,
      lastActiveDate: todayKey,
      trackSeconds: {
        ...current.trackSeconds,
        [trackId]: (current.trackSeconds[trackId] ?? 0) + deltaSeconds,
      },
    };
    setTelemetry(updated);
    void saveTelemetry(updated);
  }, []);

  const refreshDynamicCourses = useCallback(async () => {
    const uid = userRef.current?.uid ?? null;
    const feed = await fetchUserFeedPlaylists(uid).catch(() => ({
      globalPlaylists: [],
      personalPlaylists: [],
    }));
    setDynamicGlobalCourses(
      feed.globalPlaylists.map((rec) =>
        playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
      ),
    );
    setDynamicPersonalCourses(
      feed.personalPlaylists.map((rec) =>
        playlistRecordToCourse(rec, loadCachedPlaylistItems(rec.playlist_id)),
      ),
    );

    for (const rec of [...feed.globalPlaylists, ...feed.personalPlaylists]) {
      if (loadCachedPlaylistItems(rec.playlist_id)) continue;
      const items = await hydratePlaylistItems(rec.playlist_id);
      if (!items || items.length === 0) continue;
      const updatedCourse = playlistRecordToCourse(rec, items);
      if (rec.is_global) {
        setDynamicGlobalCourses((prev) =>
          prev.map((c) => (c.id === updatedCourse.id ? updatedCourse : c)),
        );
      } else {
        setDynamicPersonalCourses((prev) =>
          prev.map((c) => (c.id === updatedCourse.id ? updatedCourse : c)),
        );
      }
    }
  }, []);

  const globalCourses = useMemo(() => {
    const merged = [...dynamicGlobalCourses, ...COURSES];
    const seen = new Set<string>();
    return merged.filter((course) => {
      if (seen.has(course.id)) return false;
      seen.add(course.id);
      return true;
    });
  }, [dynamicGlobalCourses]);

  const personalCourses = useMemo(() => {
    const activeUid = user?.uid ?? null;
    const scopedLocal = customCourses.filter((c) => {
      if (c.isGlobal) return false;
      if (!c.createdBy) return true;
      return activeUid ? c.createdBy === activeUid : false;
    });

    const merged = [...dynamicPersonalCourses, ...scopedLocal];
    const seenIds = new Set<string>();
    const seenPlaylistIds = new Set<string>();
    return merged.filter((course) => {
      if (seenIds.has(course.id)) return false;
      if (course.sourcePlaylistId && seenPlaylistIds.has(course.sourcePlaylistId)) {
        return false;
      }
      seenIds.add(course.id);
      if (course.sourcePlaylistId) {
        seenPlaylistIds.add(course.sourcePlaylistId);
      }
      return true;
    });
  }, [dynamicPersonalCourses, customCourses, user?.uid]);

  const allCourses = useMemo(() => {
    const merged = [...globalCourses, ...personalCourses];
    const seen = new Set<string>();
    return merged.filter((course) => {
      if (seen.has(course.id)) return false;
      seen.add(course.id);
      return true;
    });
  }, [globalCourses, personalCourses]);

  const findCourseById = useCallback(
    (courseId: string): Course | undefined => {
      return allCourses.find((c) => c.id === courseId);
    },
    [allCourses],
  );

  const addCustomCourse = useCallback(async (course: Course) => {
    const activeUid = userRef.current?.uid ?? null;
    let scopedCourse: Course = {
      ...course,
      isCustom: true,
      isGlobal: false,
      isAdminManaged: false,
      createdBy: activeUid,
    };

    if (activeUid && course.sourcePlaylistId) {
      const savedRemote = await savePersonalPlaylistToSupabase({
        playlist_id: course.sourcePlaylistId,
        title: course.title,
        description: course.description,
        category: course.categoryLabel ?? course.trackId,
        thumbnail_url: course.thumbnailUrl,
        userId: activeUid,
      });
      if (savedRemote.ok) {
        scopedCourse = {
          ...scopedCourse,
          dbPlaylistRecordId: savedRemote.playlist.id,
        };
      }
    }

    await saveCustomCourse(scopedCourse);
    setCustomCourses((prev) => [
      scopedCourse,
      ...prev.filter((c) => c.id !== scopedCourse.id),
    ]);
  }, []);

  const deleteCustomCourse = useCallback(
    async (courseId: string) => {
      const target =
        personalCourses.find((c) => c.id === courseId) ??
        customCourses.find((c) => c.id === courseId);

      // Strictly prevent user deletion of global admin/curriculum courses
      if (target?.isGlobal) {
        return;
      }

      const activeUid = userRef.current?.uid ?? null;
      const dbRecordId =
        target?.dbPlaylistRecordId ??
        (courseId.startsWith("pl-") ? courseId.slice(3) : undefined);

      if (activeUid && dbRecordId) {
        await deletePersonalPlaylistFromSupabase(dbRecordId, activeUid);
      }

      await removeCustomCourse(courseId);
      setCustomCourses((prev) => prev.filter((c) => c.id !== courseId));
      setDynamicPersonalCourses((prev) => prev.filter((c) => c.id !== courseId));
    },
    [personalCourses, customCourses],
  );

  const getCourseProgress = useCallback(
    (courseId: string): CourseProgressSummary => {
      const course = findCourseById(courseId);
      if (!course || course.lectures.length === 0) {
        return {
          completedCount: 0,
          inProgressCount: 0,
          totalCount: 0,
          percent: 0,
          resumeLectureId: "",
        };
      }

      let completedCount = 0;
      let inProgressCount = 0;
      let mostRecentLectureId = course.lectures[0].id;
      let mostRecentTimestamp = 0;

      for (const lec of course.lectures) {
        const rec = watchProgress[lec.id];
        if (!rec) continue;
        if (rec.status === "completed") completedCount += 1;
        else if (rec.status === "in_progress") inProgressCount += 1;
        if (rec.lastWatchedAt > mostRecentTimestamp) {
          mostRecentTimestamp = rec.lastWatchedAt;
          mostRecentLectureId = lec.id;
        }
      }

      if (mostRecentTimestamp === 0) {
        const firstIncomplete = course.lectures.find(
          (l) => watchProgress[l.id]?.status !== "completed",
        );
        mostRecentLectureId = firstIncomplete?.id ?? course.lectures[0].id;
      }

      const percent = Math.round((completedCount / course.lectures.length) * 100);
      return {
        completedCount,
        inProgressCount,
        totalCount: course.lectures.length,
        percent,
        resumeLectureId: mostRecentLectureId,
      };
    },
    [findCourseById, watchProgress],
  );

  const completedCoursesCount = useMemo(() => {
    return allCourses.filter((course) => {
      const summary = getCourseProgress(course.id);
      return summary.totalCount > 0 && summary.completedCount === summary.totalCount;
    }).length;
  }, [allCourses, getCourseProgress]);

  const badgeSummaries = useMemo<BadgeProgressSummary[]>(() => {
    return MILESTONE_BADGES.map((badge) => {
      const trackLectures = allCourses
        .filter((c) => badge.trackIds.includes(c.trackId))
        .flatMap((c) => c.lectures);
      const completedLectures = trackLectures.filter(
        (lec) => watchProgress[lec.id]?.status === "completed",
      ).length;

      const totalTrackSeconds = badge.trackIds.reduce(
        (acc, tid) => acc + (telemetry.trackSeconds[tid] ?? 0),
        0,
      );
      const hoursLogged = Number((totalTrackSeconds / 3600).toFixed(2));

      const lectureRatio = Math.min(1, completedLectures / badge.requiredLectures);
      const hourRatio = Math.min(1, hoursLogged / badge.requiredHours);
      const progressPercent = Math.round(((lectureRatio * 0.7 + hourRatio * 0.3) * 100));
      const unlocked =
        completedLectures >= badge.requiredLectures || hoursLogged >= badge.requiredHours;

      return {
        badge,
        unlocked,
        completedLectures,
        hoursLogged,
        progressPercent: unlocked ? 100 : progressPercent,
      };
    });
  }, [allCourses, telemetry.trackSeconds, watchProgress]);

  const totalOfflineBytes = useMemo(() => {
    return Object.values(vault)
      .filter((item) => item.status === "downloaded")
      .reduce((sum, item) => sum + item.sizeBytes, 0);
  }, [vault]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setIsAuthLoading(true);
    setAuthError(null);
    const result = await signInWithGoogleClient();
    if (!result.ok) {
      setIsAuthLoading(false);
      setAuthError(result.error);
      return;
    }
    if (result.user) {
      setUser(result.user);
      const profile = await syncUserProfile(result.user);
      setUserProfile(profile);
    }
    if (!result.redirecting) {
      setIsAuthLoading(false);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setIsAuthLoading(true);
    await signOutGoogleClient();
    setUser(null);
    setUserProfile(null);
    setGuestRunCount(loadGuestQuotaState().count);
    setPendingTrid(loadPendingProTrid());
    setAuthError(null);
    setIsAuthLoading(false);
  }, []);

  const refreshUserProfile = useCallback(async () => {
    const activeUser = userRef.current;
    if (!activeUser) return;
    const synced = await syncUserProfile(activeUser);
    userProfileRef.current = synced;
    setUserProfile(synced);
  }, []);

  const consumeCodeRun = useCallback(async (): Promise<boolean> => {
    const activeUser = userRef.current;
    if (activeUser) {
      let currentProfile =
        userProfileRef.current ?? (await syncUserProfile(activeUser));

      if (currentProfile.is_pro) {
        if (isProExpired(currentProfile)) {
          currentProfile = await expireUserProInDatabase(currentProfile);
          userProfileRef.current = currentProfile;
          setUserProfile(currentProfile);
        } else {
          return true;
        }
      }

      const today = getTodayDateString();
      const effectiveUsed =
        !currentProfile.last_run_date || currentProfile.last_run_date < today
          ? 0
          : currentProfile.daily_run_count;

      if (effectiveUsed >= FREE_DAILY_RUN_LIMIT) {
        setProModalOpen(true);
        return false;
      }

      const updated = await incrementUserProfileRun(currentProfile);
      userProfileRef.current = updated;
      setUserProfile(updated);
      return true;
    }

    const guestState = loadGuestQuotaState();
    if (guestState.count >= FREE_DAILY_RUN_LIMIT) {
      setGuestRunCount(guestState.count);
      setProModalOpen(true);
      return false;
    }

    const nextGuestState = incrementGuestQuotaState();
    setGuestRunCount(nextGuestState.count);
    return true;
  }, []);

  const submitProPayment = useCallback(
    async (params: {
      trid: string;
      file: File;
      emailOverride?: string;
      plan?: ProPlanKey;
    }) => {
      const outcome = await submitProPaymentWithReceipt({
        ...params,
        authUser: userRef.current,
      });
      if (outcome.ok) {
        setPendingTrid(outcome.record);
      }
      return outcome;
    },
    [],
  );

  const isPro = Boolean(
    userProfile?.is_pro && !isProExpired(userProfile),
  );
  const isAdmin = Boolean(
    userProfile?.is_admin || user?.email?.toLowerCase() === ADMIN_EMAIL,
  );
  const dailyRunsLimit = FREE_DAILY_RUN_LIMIT;
  const dailyRunsUsed = useMemo(() => {
    if (user && userProfile) {
      const today = getTodayDateString();
      return !userProfile.last_run_date || userProfile.last_run_date < today
        ? 0
        : userProfile.daily_run_count;
    }
    return guestRunCount;
  }, [user, userProfile, guestRunCount]);

  const runsRemaining = useMemo(
    () =>
      isPro
        ? Number.POSITIVE_INFINITY
        : Math.max(0, dailyRunsLimit - dailyRunsUsed),
    [isPro, dailyRunsLimit, dailyRunsUsed],
  );

  const value = useMemo<MyTubeContextValue>(
    () => ({
      hydrated,
      user,
      userProfile,
      isPro,
      isAdmin,
      dailyRunsUsed,
      dailyRunsLimit,
      runsRemaining,
      pendingTrid,
      proModalOpen,
      setProModalOpen,
      systemNotice,
      setSystemNotice,
      refreshUserProfile,
      consumeCodeRun,
      submitProPayment,
      isAuthLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      preferences,
      customCourses,
      globalCourses,
      personalCourses,
      allCourses,
      refreshDynamicCourses,
      importModalOpen,
      setImportModalOpen,
      addCustomCourse,
      deleteCustomCourse,
      findCourseById,
      watchProgress,
      notes,
      vault,
      telemetry,
      platformStatus,
      storageQuota,
      updatePreferences,
      updateWatchProgress,
      toggleLectureCompleted,
      saveLectureNote,
      queueOfflineDownload,
      queueCourseOffline,
      removeOfflineDownload,
      recordStudySeconds,
      getCourseProgress,
      badgeSummaries,
      completedCoursesCount,
      totalOfflineBytes,
    }),
    [
      hydrated,
      user,
      userProfile,
      isPro,
      isAdmin,
      dailyRunsUsed,
      dailyRunsLimit,
      runsRemaining,
      pendingTrid,
      proModalOpen,
      systemNotice,
      refreshUserProfile,
      consumeCodeRun,
      submitProPayment,
      isAuthLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      preferences,
      customCourses,
      globalCourses,
      personalCourses,
      allCourses,
      refreshDynamicCourses,
      importModalOpen,
      addCustomCourse,
      deleteCustomCourse,
      findCourseById,
      watchProgress,
      notes,
      vault,
      telemetry,
      platformStatus,
      storageQuota,
      updatePreferences,
      updateWatchProgress,
      toggleLectureCompleted,
      saveLectureNote,
      queueOfflineDownload,
      queueCourseOffline,
      removeOfflineDownload,
      recordStudySeconds,
      getCourseProgress,
      badgeSummaries,
      completedCoursesCount,
      totalOfflineBytes,
    ],
  );

  return <MyTubeContext.Provider value={value}>{children}</MyTubeContext.Provider>;
}

export function useMyTube(): MyTubeContextValue {
  const ctx = useContext(MyTubeContext);
  if (!ctx) {
    throw new Error("useMyTube must be used inside MyTubeProvider");
  }
  return ctx;
}
