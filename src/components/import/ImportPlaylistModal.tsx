"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  Link2,
  ListPlus,
  Loader2,
  Play,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { TECH_TRACKS, formatDuration, getCourseWatchHref } from "@/data/curriculum";
import { useMyTube } from "@/context/MyTubeProvider";
import {
  buildCustomCourse,
  extractPlaylistId,
  fetchYouTubePlaylist,
  parseManualVideoEntries,
  type FetchedPlaylistData,
} from "@/lib/import/playlistImporter";
import type { TrackId } from "@/types/mytube";

export function ImportPlaylistModal() {
  const router = useRouter();
  const { user, importModalOpen, setImportModalOpen, addCustomCourse } = useMyTube();

  const [mode, setMode] = useState<"url" | "manual">("url");
  const [playlistInput, setPlaylistInput] = useState("");
  const [trackId, setTrackId] = useState<TrackId>("ai-llms");
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKey, setApiKey] = useState("");

  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<FetchedPlaylistData | null>(null);
  const [editableTitle, setEditableTitle] = useState("");
  const [editableInstructor, setEditableInstructor] = useState("");

  // Manual quick-add fields
  const [manualTitle, setManualTitle] = useState("");
  const [manualInstructor, setManualInstructor] = useState("");
  const [manualVideosText, setManualVideosText] = useState("");
  const [saving, setSaving] = useState(false);

  const extractedPlaylistId = useMemo(
    () => extractPlaylistId(playlistInput),
    [playlistInput],
  );

  const parsedManualVideos = useMemo(
    () => parseManualVideoEntries(manualVideosText),
    [manualVideosText],
  );

  useEffect(() => {
    if (!importModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setImportModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importModalOpen, setImportModalOpen]);

  if (!importModalOpen) return null;

  const resetAndClose = () => {
    setImportModalOpen(false);
    setFetchError(null);
  };

  const handleFetchPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extractedPlaylistId) {
      setFetchError(
        "Please paste a valid YouTube playlist link (for example, youtube.com/playlist?list=PL...) or add videos manually.",
      );
      return;
    }

    setFetching(true);
    setFetchError(null);
    setPreviewData(null);

    const result = await fetchYouTubePlaylist(extractedPlaylistId, apiKey);
    setFetching(false);

    if (!result.ok) {
      setFetchError(
        "We couldn't load this playlist automatically right now. You can add the video links manually below.",
      );
      return;
    }

    setPreviewData(result.data);
    setEditableTitle(result.data.title);
    setEditableInstructor(result.data.instructor);
  };

  const handleSaveFetchedCourse = async (launchImmediately: boolean) => {
    if (!previewData || previewData.items.length === 0) return;
    setSaving(true);
    const course = buildCustomCourse({
      title: editableTitle || previewData.title,
      instructor: editableInstructor || previewData.instructor,
      trackId,
      sourcePlaylistId: previewData.playlistId,
      thumbnailUrl: previewData.thumbnailUrl,
      items: previewData.items,
    });
    await addCustomCourse(course);
    setSaving(false);
    setPreviewData(null);
    setPlaylistInput("");
    resetAndClose();
    if (launchImmediately) {
      router.push(getCourseWatchHref(course, course.lectures[0]?.id));
    }
  };

  const handleSaveManualCourse = async (
    e: React.FormEvent,
    launchImmediately = false,
  ) => {
    e.preventDefault();
    if (!manualTitle.trim() || parsedManualVideos.length === 0) return;
    setSaving(true);

    const course = buildCustomCourse({
      title: manualTitle.trim(),
      instructor: manualInstructor.trim() || "YouTube Creator",
      trackId,
      sourcePlaylistId: extractedPlaylistId ?? undefined,
      items: parsedManualVideos.map((entry, idx) => ({
        youtubeId: entry.youtubeId,
        title: entry.customTitle ?? `Lesson ${idx + 1}`,
        instructor: manualInstructor.trim() || "YouTube Creator",
        durationSeconds: 1800,
      })),
    });

    await addCustomCourse(course);
    setSaving(false);
    setManualTitle("");
    setManualInstructor("");
    setManualVideosText("");
    resetAndClose();
    if (launchImmediately) {
      router.push(getCourseWatchHref(course, course.lectures[0]?.id));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-playlist-title"
    >
      <div className="glass-panel-strong relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/[0.12] shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#00E5FF]">
              <ListPlus className="h-3.5 w-3.5" />
              <span>Custom Playlist</span>
            </div>
            <h2 id="import-playlist-title" className="mt-1 text-lg font-bold text-white">
              Add Playlist from YouTube
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {user
                ? "Private to your account — synced across your devices and never published globally."
                : "Guest mode saves privately on this device only. Sign in with Google to sync across devices."}
            </p>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg border border-white/[0.08] p-2 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-white/[0.06] bg-white/[0.02] px-6 py-3">
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0a0a0c] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("url");
                setFetchError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === "url"
                  ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Paste Playlist Link</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("manual");
                setFetchError(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === "manual"
                  ? "bg-[#6366F1]/25 text-[#c7d2fe]"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Videos Manually</span>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Shared Topic Selector */}
          <div className="space-y-1.5">
            <label
              htmlFor="importer-track-select"
              className="block text-xs font-medium text-zinc-300"
            >
              Topic Category
            </label>
            <select
              id="importer-track-select"
              value={trackId}
              onChange={(e) => setTrackId(e.target.value as TrackId)}
              className="w-full rounded-xl border border-white/[0.1] bg-[#0d0d12] px-3.5 py-2.5 text-sm text-white focus:border-[#00E5FF]/50 focus:outline-none"
            >
              {TECH_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.title}
                </option>
              ))}
            </select>
          </div>

          {mode === "url" ? (
            <div className="space-y-4">
              <form onSubmit={handleFetchPlaylist} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="playlist-url-input"
                      className="text-xs font-medium text-zinc-300"
                    >
                      YouTube Playlist Link
                    </label>
                    {extractedPlaylistId && (
                      <span className="rounded bg-[#00E5FF]/15 px-2 py-0.5 text-[11px] font-medium text-[#00E5FF]">
                        Playlist found
                      </span>
                    )}
                  </div>
                  <input
                    id="playlist-url-input"
                    type="text"
                    value={playlistInput}
                    onChange={(e) => setPlaylistInput(e.target.value)}
                    placeholder="https://www.youtube.com/playlist?list=..."
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0d0d12] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#00E5FF]/50 focus:outline-none"
                  />
                </div>

                {/* Optional YouTube API Key */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowApiKey((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
                  >
                    <KeyRound className="h-3 w-3 text-[#6366F1]" />
                    <span>Optional: Add YouTube API Key</span>
                    {showApiKey ? (
                      <ChevronUp className="h-3 w-3" />
                    ) : (
                      <ChevronDown className="h-3 w-3" />
                    )}
                  </button>
                  {showApiKey && (
                    <input
                      type="password"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Paste key (optional — leave blank to fetch automatically)"
                      className="mt-2 w-full rounded-xl border border-white/[0.08] bg-[#0d0d12] px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#6366F1]/50 focus:outline-none"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={fetching || !playlistInput.trim()}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2 text-xs font-semibold text-[#0a0a0c] transition-opacity hover:opacity-90 disabled:opacity-40"
                  >
                    {fetching ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Loading Playlist...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Load Playlist</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {fetchError && (
                <div className="space-y-2 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <p className="leading-relaxed">{fetchError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode("manual")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-400/20"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add Videos Manually Instead</span>
                  </button>
                </div>
              )}

              {previewData && (
                <div className="space-y-4 rounded-xl border border-[#00E5FF]/30 bg-[#0d0d13] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Found {previewData.items.length} videos
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-400">
                        Course Title
                      </label>
                      <input
                        type="text"
                        value={editableTitle}
                        onChange={(e) => setEditableTitle(e.target.value)}
                        className="w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] px-3 py-1.5 text-xs text-white focus:border-[#00E5FF]/50 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-zinc-400">
                        Creator / Channel
                      </label>
                      <input
                        type="text"
                        value={editableInstructor}
                        onChange={(e) => setEditableInstructor(e.target.value)}
                        className="w-full rounded-lg border border-white/[0.1] bg-[#0a0a0c] px-3 py-1.5 text-xs text-white focus:border-[#00E5FF]/50 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                    {previewData.items.map((item, idx) => (
                      <div
                        key={item.youtubeId}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-xs text-zinc-500">{idx + 1}.</span>
                          <span className="truncate text-zinc-200">{item.title}</span>
                        </div>
                        <span className="shrink-0 text-xs text-zinc-400">
                          {formatDuration(item.durationSeconds)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveFetchedCourse(false)}
                      className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08]"
                    >
                      Save to Courses
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveFetchedCourse(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#00E5FF] px-4 py-2 text-xs font-semibold text-[#0a0a0c] hover:opacity-90"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Save &amp; Start Watching</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => void handleSaveManualCourse(e, false)}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-title-input"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Playlist Title *
                  </label>
                  <input
                    id="manual-title-input"
                    type="text"
                    required
                    value={manualTitle}
                    onChange={(e) => setManualTitle(e.target.value)}
                    placeholder="e.g., Web Design Basics"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0d0d12] px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#00E5FF]/50 focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-instructor-input"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Creator / Channel
                  </label>
                  <input
                    id="manual-instructor-input"
                    type="text"
                    value={manualInstructor}
                    onChange={(e) => setManualInstructor(e.target.value)}
                    placeholder="e.g., Stanford Online"
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0d0d12] px-3.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-[#00E5FF]/50 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="manual-videos-textarea"
                    className="text-xs font-medium text-zinc-300"
                  >
                    YouTube Video Links (one per line) *
                  </label>
                  <span className="rounded bg-[#6366F1]/20 px-2 py-0.5 text-[11px] font-medium text-[#c7d2fe]">
                    {parsedManualVideos.length}{" "}
                    {parsedManualVideos.length === 1 ? "video" : "videos"} ready
                  </span>
                </div>
                <textarea
                  id="manual-videos-textarea"
                  required
                  rows={5}
                  value={manualVideosText}
                  onChange={(e) => setManualVideosText(e.target.value)}
                  placeholder={`https://www.youtube.com/watch?v=kCc8FmEb1nY | Lesson 1: Intro\nhttps://youtu.be/zjkBMFhNj_g | Lesson 2: Next Steps`}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0d0d12] p-3 text-xs leading-relaxed text-white placeholder:text-zinc-600 focus:border-[#00E5FF]/50 focus:outline-none"
                />
                <p className="text-xs text-zinc-500">
                  Tip: Add <code className="text-zinc-300">| Lesson Name</code> after a link
                  if you want a custom title.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving || !manualTitle.trim() || parsedManualVideos.length === 0}
                  className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-40"
                >
                  Save to Courses
                </button>
                <button
                  type="button"
                  disabled={saving || !manualTitle.trim() || parsedManualVideos.length === 0}
                  onClick={(e) => void handleSaveManualCourse(e, true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2 text-xs font-semibold text-[#0a0a0c] hover:opacity-90 disabled:opacity-40"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Save &amp; Start Watching</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
