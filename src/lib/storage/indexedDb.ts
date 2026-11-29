import type {
  Course,
  NoteRecord,
  OfflineVaultRecord,
  StudyTelemetry,
  WatchProgressRecord,
} from "@/types/mytube";

const DB_NAME = "mytube-engineering-db";
const DB_VERSION = 3;

const STORES = {
  WATCH_PROGRESS: "watch_progress",
  NOTES: "markdown_notes",
  OFFLINE_VAULT: "offline_vault",
  TELEMETRY: "telemetry",
  CUSTOM_COURSES: "custom_courses",
} as const;

const TELEMETRY_KEY = "global_telemetry";

export const DEFAULT_TELEMETRY: StudyTelemetry = {
  totalStudySeconds: 0,
  sessionsCompleted: 0,
  streakDays: 1,
  lastActiveDate: "",
  trackSeconds: {
    "web-dev": 0,
    "backend-systems": 0,
    "ai-llms": 0,
    "dsa-cs": 0,
    "mobile-eng": 0,
    "cloud-devops": 0,
    "database-systems": 0,
    "robotics-ai": 0,
  },
};

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        const tx = request.transaction;
        const oldVersion = event.oldVersion ?? 0;

        if (!db.objectStoreNames.contains(STORES.WATCH_PROGRESS)) {
          db.createObjectStore(STORES.WATCH_PROGRESS, { keyPath: "lectureId" });
        } else if (oldVersion > 0 && oldVersion < 3 && tx) {
          // Clear outdated fixture progress from earlier 4-track catalog
          tx.objectStore(STORES.WATCH_PROGRESS).clear();
        }

        if (!db.objectStoreNames.contains(STORES.NOTES)) {
          db.createObjectStore(STORES.NOTES, { keyPath: "lectureId" });
        }

        if (!db.objectStoreNames.contains(STORES.OFFLINE_VAULT)) {
          db.createObjectStore(STORES.OFFLINE_VAULT, { keyPath: "lectureId" });
        } else if (oldVersion > 0 && oldVersion < 3 && tx) {
          // Clear outdated cached dummy/404 video entries
          tx.objectStore(STORES.OFFLINE_VAULT).clear();
        }

        if (!db.objectStoreNames.contains(STORES.TELEMETRY)) {
          db.createObjectStore(STORES.TELEMETRY, { keyPath: "id" });
        } else if (oldVersion > 0 && oldVersion < 3 && tx) {
          tx.objectStore(STORES.TELEMETRY).clear();
        }

        if (!db.objectStoreNames.contains(STORES.CUSTOM_COURSES)) {
          db.createObjectStore(STORES.CUSTOM_COURSES, { keyPath: "id" });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as T[]) ?? []);
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getAllWatchProgress(): Promise<WatchProgressRecord[]> {
  return getAllFromStore<WatchProgressRecord>(STORES.WATCH_PROGRESS);
}

export async function saveWatchProgress(record: WatchProgressRecord): Promise<void> {
  await putInStore(STORES.WATCH_PROGRESS, record);
  // Mirror lightweight snapshot to localStorage for instant resilience
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        `mytube:last_lecture:${record.courseId}`,
        JSON.stringify({
          lectureId: record.lectureId,
          positionSeconds: record.positionSeconds,
          updatedAt: record.lastWatchedAt,
        }),
      );
    } catch {
      // ignore
    }
  }
}

export async function getAllNotes(): Promise<NoteRecord[]> {
  return getAllFromStore<NoteRecord>(STORES.NOTES);
}

export async function saveNoteRecord(record: NoteRecord): Promise<void> {
  await putInStore(STORES.NOTES, record);
}

export async function getAllVaultItems(): Promise<OfflineVaultRecord[]> {
  return getAllFromStore<OfflineVaultRecord>(STORES.OFFLINE_VAULT);
}

export async function saveVaultItem(record: OfflineVaultRecord): Promise<void> {
  await putInStore(STORES.OFFLINE_VAULT, record);
}

export async function removeVaultItem(lectureId: string): Promise<void> {
  await deleteFromStore(STORES.OFFLINE_VAULT, lectureId);
}

export async function getAllCustomCourses(): Promise<Course[]> {
  return getAllFromStore<Course>(STORES.CUSTOM_COURSES);
}

export async function saveCustomCourse(course: Course): Promise<void> {
  await putInStore(STORES.CUSTOM_COURSES, course);
}

export async function removeCustomCourse(courseId: string): Promise<void> {
  await deleteFromStore(STORES.CUSTOM_COURSES, courseId);
}

export async function getTelemetry(): Promise<StudyTelemetry> {
  const db = await openDatabase();
  if (!db) return DEFAULT_TELEMETRY;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORES.TELEMETRY, "readonly");
      const store = tx.objectStore(STORES.TELEMETRY);
      const req = store.get(TELEMETRY_KEY);
      req.onsuccess = () => {
        const res = req.result as ({ id: string } & StudyTelemetry) | undefined;
        if (!res) {
          resolve(DEFAULT_TELEMETRY);
          return;
        }
        resolve({
          totalStudySeconds: res.totalStudySeconds ?? 0,
          sessionsCompleted: res.sessionsCompleted ?? 0,
          streakDays: res.streakDays ?? 1,
          lastActiveDate: res.lastActiveDate ?? "",
          trackSeconds: {
            ...DEFAULT_TELEMETRY.trackSeconds,
            ...(res.trackSeconds ?? {}),
          },
        });
      };
      req.onerror = () => resolve(DEFAULT_TELEMETRY);
    } catch {
      resolve(DEFAULT_TELEMETRY);
    }
  });
}

export async function saveTelemetry(telemetry: StudyTelemetry): Promise<void> {
  await putInStore(STORES.TELEMETRY, { id: TELEMETRY_KEY, ...telemetry });
}

export async function estimateBrowserStorageQuota(): Promise<{
  usageBytes: number;
  quotaBytes: number;
}> {
  if (
    typeof navigator !== "undefined" &&
    navigator.storage &&
    typeof navigator.storage.estimate === "function"
  ) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usageBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 512 * 1024 * 1024,
      };
    } catch {
      // fall through
    }
  }
  return {
    usageBytes: 0,
    quotaBytes: 512 * 1024 * 1024,
  };
}
