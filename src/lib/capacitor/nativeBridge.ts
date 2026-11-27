import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Network } from "@capacitor/network";
import { Preferences } from "@capacitor/preferences";

export interface PlatformStatus {
  isNative: boolean;
  platform: "android" | "ios" | "web";
  connected: boolean;
  connectionType: string;
  storageBackend: "capacitor-filesystem" | "indexeddb";
}

const VAULT_DIR = "mytube-vault";

export function detectPlatform(): {
  isNative: boolean;
  platform: "android" | "ios" | "web";
} {
  if (typeof window === "undefined") {
    return { isNative: false, platform: "web" };
  }
  const isNative = Capacitor.isNativePlatform();
  const raw = Capacitor.getPlatform();
  const platform = raw === "android" || raw === "ios" ? raw : "web";
  return { isNative, platform };
}

export async function getNativeNetworkStatus(): Promise<{
  connected: boolean;
  connectionType: string;
}> {
  if (typeof window === "undefined") {
    return { connected: true, connectionType: "unknown" };
  }
  try {
    const status = await Network.getStatus();
    return {
      connected: status.connected,
      connectionType: status.connectionType,
    };
  } catch {
    return {
      connected: typeof navigator !== "undefined" ? navigator.onLine : true,
      connectionType: typeof navigator !== "undefined" && navigator.onLine ? "wifi" : "none",
    };
  }
}

export async function subscribeNetworkChanges(
  onChange: (status: { connected: boolean; connectionType: string }) => void,
): Promise<() => void> {
  if (typeof window === "undefined") return () => {};

  let removeCapListener: (() => Promise<void>) | undefined;
  try {
    const handle = await Network.addListener("networkStatusChange", (status) => {
      onChange({
        connected: status.connected,
        connectionType: status.connectionType,
      });
    });
    removeCapListener = () => handle.remove();
  } catch {
    // Fallback to browser online/offline events below
  }

  const onOnline = () => onChange({ connected: true, connectionType: "browser" });
  const onOffline = () => onChange({ connected: false, connectionType: "none" });
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);

  return () => {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
    if (removeCapListener) {
      void removeCapListener();
    }
  };
}

/**
 * Persists offline lecture package via Capacitor Filesystem when running natively on Android,
 * returning the native file URI/path for offline playback & background download verification.
 */
export async function writeNativeOfflineBundle(
  lectureId: string,
  bundleJson: string,
): Promise<{ nativePath?: string; backend: "capacitor-filesystem" | "indexeddb" }> {
  const { isNative } = detectPlatform();
  if (!isNative) {
    return { backend: "indexeddb" };
  }

  try {
    await Filesystem.mkdir({
      path: VAULT_DIR,
      directory: Directory.Data,
      recursive: true,
    }).catch(() => undefined);

    const filePath = `${VAULT_DIR}/${lectureId}.json`;
    const result = await Filesystem.writeFile({
      path: filePath,
      data: bundleJson,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });

    await Preferences.set({
      key: `vault:${lectureId}`,
      value: result.uri,
    });

    return {
      nativePath: result.uri,
      backend: "capacitor-filesystem",
    };
  } catch {
    return { backend: "indexeddb" };
  }
}

export async function removeNativeOfflineBundle(lectureId: string): Promise<void> {
  const { isNative } = detectPlatform();
  if (!isNative) return;
  try {
    await Filesystem.deleteFile({
      path: `${VAULT_DIR}/${lectureId}.json`,
      directory: Directory.Data,
    });
    await Preferences.remove({ key: `vault:${lectureId}` });
  } catch {
    // Ignore missing file on native filesystem
  }
}
