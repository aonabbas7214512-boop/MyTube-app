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
  consumeGoogleRedirectResult,
  loadStoredAuthUser,
  signInWithGoogleClient,
  signOutGoogleClient,
} from "@/lib/auth/googleAuth";
import type {
  AuthUser,
  Course,
  Lecture,
  LectureProgressStatus,
  MilestoneBadge,
  NoteRecord,
  OfflineVaultRecord,
  StudyTelemetry,
  TrackId,
  UserPreferences,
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
  isAuthLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  preferences: UserPreferences;
  customCourses: Course[];
  allCourses: Course[];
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
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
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

  useEffect(() => {
    telemetryRef.current = telemetry;
  }, [telemetry]);

  useEffect(() => {
    vaultRef.current = vault;
  }, [vault]);

  useEffect(() => {
    let active = true;
    let unsubNetwork: (() => void) | undefined;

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
        redirectUser,
        storedUser,
      ] = await Promise.all([
        getAllWatchProgress(),
        getAllNotes(),
        getAllVaultItems(),
        getAllCustomCourses(),
        getTelemetry(),
        estimateBrowserStorageQuota(),
        getNativeNetworkStatus(),
        consumeGoogleRedirectResult(),
        loadStoredAuthUser(),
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

      setPreferences(prefs);
      setUser(redirectUser ?? storedUser);
      setCustomCourses(
        [...customCoursesList].sort((a, b) => (b.importedAt ?? 0) - (a.importedAt ?? 0)),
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
      if (unsubNetwork) unsubNetwork();
    };
  }, []);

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

  const allCourses = useMemo(() => {
    return [...COURSES, ...customCourses];
  }, [customCourses]);

  const findCourseById = useCallback(
    (courseId: string): Course | undefined => {
      return allCourses.find((c) => c.id === courseId);
    },
    [allCourses],
  );

  const addCustomCourse = useCallback(async (course: Course) => {
    await saveCustomCourse(course);
    setCustomCourses((prev) => [course, ...prev.filter((c) => c.id !== course.id)]);
  }, []);

  const deleteCustomCourse = useCallback(async (courseId: string) => {
    await removeCustomCourse(courseId);
    setCustomCourses((prev) => prev.filter((c) => c.id !== courseId));
  }, []);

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
    setIsAuthLoading(false);
    if (result.ok) {
      setUser(result.user);
      return;
    }
    setAuthError(result.error);
  }, []);

  const signOutUser = useCallback(async () => {
    setIsAuthLoading(true);
    await signOutGoogleClient();
    setUser(null);
    setAuthError(null);
    setIsAuthLoading(false);
  }, []);

  const value = useMemo<MyTubeContextValue>(
    () => ({
      hydrated,
      user,
      isAuthLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      preferences,
      customCourses,
      allCourses,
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
      isAuthLoading,
      authError,
      clearAuthError,
      signInWithGoogle,
      signOutUser,
      preferences,
      customCourses,
      allCourses,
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
