"use client";

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  FastForward,
  HardDrive,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  SkipForward,
  Sparkles,
} from "lucide-react";
import { formatDuration } from "@/data/curriculum";
import type { Lecture, PlaybackSpeed } from "@/types/mytube";

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (event: { target: YTPlayerInstance }) => void;
            onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
            onError?: () => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
}

export interface YouTubePlayerHandle {
  seekTo: (seconds: number) => void;
  getCurrentTime: () => number;
  togglePlay: () => void;
}

interface YouTubePlayerWrapperProps {
  lecture: Lecture;
  initialTimeSeconds: number;
  playbackSpeed: PlaybackSpeed;
  autoNext: boolean;
  minimalMode: boolean;
  isOfflineCached: boolean;
  isOnline: boolean;
  hasNextLecture: boolean;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onAutoNextToggle: () => void;
  onMinimalModeToggle: () => void;
  onTimeUpdate: (seconds: number, duration: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
  onLectureEnded: () => void;
}

const SPEED_OPTIONS: PlaybackSpeed[] = [1, 1.25, 1.5, 2];

let ytScriptLoadingPromise: Promise<void> | null = null;

function ensureYouTubeIframeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT && typeof window.YT.Player === "function") {
    return Promise.resolve();
  }
  if (ytScriptLoadingPromise) return ytScriptLoadingPromise;

  ytScriptLoadingPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    const prevCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (prevCallback) prevCallback();
      resolve();
    };

    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytScriptLoadingPromise = null;
        reject(new Error("YouTube IFrame API failed to load"));
      };
      document.head.appendChild(script);
    }

    setTimeout(() => {
      if (!window.YT || typeof window.YT.Player !== "function") {
        ytScriptLoadingPromise = null;
        reject(new Error("YouTube IFrame API timed out"));
      }
    }, 9000);
  });

  return ytScriptLoadingPromise;
}

export const YouTubePlayerWrapper = forwardRef<
  YouTubePlayerHandle,
  YouTubePlayerWrapperProps
>(function YouTubePlayerWrapper(
  {
    lecture,
    initialTimeSeconds,
    playbackSpeed,
    autoNext,
    minimalMode,
    isOfflineCached,
    isOnline,
    hasNextLecture,
    onSpeedChange,
    onAutoNextToggle,
    onMinimalModeToggle,
    onTimeUpdate,
    onPlayStateChange,
    onLectureEnded,
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(initialTimeSeconds);
  const [duration, setDuration] = useState(lecture.durationSeconds);
  const [playerMode, setPlayerMode] = useState<"youtube" | "offline-console">(
    !isOnline && isOfflineCached ? "offline-console" : "youtube",
  );
  const [embedError, setEmbedError] = useState(false);
  const [autoNextCountdown, setAutoNextCountdown] = useState<number | null>(null);

  const currentTimeRef = useRef(currentTime);
  const durationRef = useRef(duration);
  const initialStartRef = useRef(initialTimeSeconds);
  const playbackSpeedRef = useRef(playbackSpeed);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onLectureEndedRef = useRef(onLectureEnded);
  const onPlayStateChangeRef = useRef(onPlayStateChange);
  const autoNextRef = useRef(autoNext);
  const hasNextRef = useRef(hasNextLecture);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    playbackSpeedRef.current = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
    onLectureEndedRef.current = onLectureEnded;
    onPlayStateChangeRef.current = onPlayStateChange;
    autoNextRef.current = autoNext;
    hasNextRef.current = hasNextLecture;
  }, [onTimeUpdate, onLectureEnded, onPlayStateChange, autoNext, hasNextLecture]);

  const seekTo = useCallback(
    (seconds: number) => {
      const clamped = Math.max(0, Math.min(seconds, durationRef.current));
      setCurrentTime(clamped);
      if (playerMode === "youtube" && playerRef.current) {
        try {
          playerRef.current.seekTo(clamped, true);
        } catch {
          // ignore if player not ready yet
        }
      }
      onTimeUpdateRef.current(clamped, durationRef.current);
    },
    [playerMode],
  );

  const togglePlay = useCallback(() => {
    if (playerMode === "offline-console") {
      setIsPlaying((prev) => {
        const next = !prev;
        onPlayStateChangeRef.current?.(next);
        return next;
      });
      return;
    }

    if (!playerRef.current) return;
    try {
      if (isPlaying) {
        playerRef.current.pauseVideo();
      } else {
        playerRef.current.playVideo();
      }
    } catch {
      // ignore
    }
  }, [isPlaying, playerMode]);

  useImperativeHandle(
    ref,
    () => ({
      seekTo,
      getCurrentTime: () => currentTimeRef.current,
      togglePlay,
    }),
    [seekTo, togglePlay],
  );

  // Initialize / Re-initialize YouTube IFrame Player
  useEffect(() => {
    if (playerMode !== "youtube") return;
    let cancelled = false;
    let readyTimeout: ReturnType<typeof setTimeout> | null = null;

    async function mountPlayer() {
      if (!hostRef.current) return;
      try {
        await ensureYouTubeIframeApi();
        if (cancelled || !hostRef.current || !window.YT) return;

        hostRef.current.innerHTML = "";
        const targetEl = document.createElement("div");
        targetEl.className = "w-full h-full";
        hostRef.current.appendChild(targetEl);

        const safeOrigin =
          typeof window !== "undefined" &&
          (window.location.protocol === "https:" || window.location.protocol === "http:")
            ? window.location.origin
            : undefined;

        let playerReady = false;
        readyTimeout = setTimeout(() => {
          if (!cancelled && !playerReady) {
            setEmbedError(true);
          }
        }, 10000);

        const player = new window.YT.Player(targetEl, {
          height: "100%",
          width: "100%",
          ...(lecture.youtubeId ? { videoId: lecture.youtubeId } : {}),
          host: "https://www.youtube-nocookie.com",
          playerVars: {
            autoplay: 0,
            enablejsapi: 1,
            ...(safeOrigin ? { origin: safeOrigin } : {}),
            ...(lecture.playlistId && !lecture.youtubeId
              ? { listType: "playlist", list: lecture.playlistId }
              : {}),
            controls: minimalMode ? 0 : 1,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            cc_load_policy: 0,
            playsinline: 1,
            start: Math.floor(initialStartRef.current),
          },
          events: {
            onReady: (ev) => {
              playerReady = true;
              if (readyTimeout) clearTimeout(readyTimeout);
              if (cancelled) return;
              try {
                ev.target.setPlaybackRate(playbackSpeedRef.current);
                const ytDuration = ev.target.getDuration();
                if (ytDuration > 0) {
                  setDuration(ytDuration);
                }
              } catch {
                // ignore
              }
            },
            onStateChange: (ev) => {
              if (cancelled) return;
              const state = window.YT?.PlayerState;
              if (!state) return;
              if (ev.data === state.PLAYING) {
                setIsPlaying(true);
                setAutoNextCountdown(null);
                onPlayStateChangeRef.current?.(true);
              } else if (ev.data === state.PAUSED) {
                setIsPlaying(false);
                onPlayStateChangeRef.current?.(false);
              } else if (ev.data === state.ENDED) {
                setIsPlaying(false);
                onPlayStateChangeRef.current?.(false);
                onTimeUpdateRef.current(durationRef.current, durationRef.current);
                if (autoNextRef.current && hasNextRef.current) {
                  setAutoNextCountdown(4);
                } else {
                  onLectureEndedRef.current();
                }
              }
            },
            onError: () => {
              if (readyTimeout) clearTimeout(readyTimeout);
              if (cancelled) return;
              setEmbedError(true);
              setIsPlaying(false);
              onPlayStateChangeRef.current?.(false);
            },
          },
        });

        playerRef.current = player;
      } catch {
        if (readyTimeout) clearTimeout(readyTimeout);
        if (!cancelled) {
          setEmbedError(true);
        }
      }
    }

    void mountPlayer();

    return () => {
      cancelled = true;
      if (readyTimeout) clearTimeout(readyTimeout);
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [lecture.id, lecture.youtubeId, lecture.playlistId, minimalMode, playerMode]);

  // Apply playback speed updates live
  useEffect(() => {
    if (playerMode === "youtube" && playerRef.current) {
      try {
        playerRef.current.setPlaybackRate(playbackSpeed);
      } catch {
        // ignore
      }
    }
  }, [playbackSpeed, playerMode]);

  // Poll YouTube time or advance offline console clock
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      if (playerMode === "youtube" && playerRef.current) {
        try {
          const t = playerRef.current.getCurrentTime();
          const d = playerRef.current.getDuration() || lecture.durationSeconds;
          if (!Number.isNaN(t)) {
            setCurrentTime(t);
            setDuration(d);
            onTimeUpdateRef.current(t, d);
          }
        } catch {
          // ignore
        }
      } else if (playerMode === "offline-console") {
        setCurrentTime((prev) => {
          const next = Math.min(durationRef.current, prev + playbackSpeed);
          onTimeUpdateRef.current(next, durationRef.current);
          if (next >= durationRef.current) {
            setIsPlaying(false);
            onPlayStateChangeRef.current?.(false);
            if (autoNextRef.current && hasNextRef.current) {
              setAutoNextCountdown(4);
            } else {
              onLectureEndedRef.current();
            }
          }
          return next;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, playerMode, playbackSpeed, lecture.durationSeconds]);

  // Auto-next countdown handler
  useEffect(() => {
    if (autoNextCountdown === null) return;
    if (autoNextCountdown <= 0) {
      setAutoNextCountdown(null);
      onLectureEndedRef.current();
      return;
    }
    const timer = setTimeout(() => {
      setAutoNextCountdown((prev) => (prev === null ? null : prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [autoNextCountdown]);

  const activeChapter = [...lecture.chapters]
    .reverse()
    .find((ch) => currentTime >= ch.startSeconds);

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="space-y-3">
      {/* Main Video Container */}
      <div className="glass-panel-strong relative aspect-video w-full overflow-hidden rounded-2xl border border-white/[0.1] bg-black shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        {playerMode === "youtube" && !embedError ? (
          <div ref={hostRef} className="h-full w-full" />
        ) : (
          <div className="obsidian-grid flex h-full w-full flex-col justify-between bg-[#09090d] p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-3 py-1 text-xs font-medium text-[#00E5FF]">
                {isOfflineCached ? (
                  <>
                    <HardDrive className="h-3.5 w-3.5" />
                    <span>Saved Offline</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                    <span className="text-amber-200">Video Offline — Lesson Overview</span>
                  </>
                )}
              </div>
              <span className="text-xs text-zinc-400">
                {lecture.youtubeId
                  ? `Video ID: ${lecture.youtubeId}`
                  : `Playlist ID: ${lecture.playlistId ?? "N/A"}`}
              </span>
            </div>

            <div className="my-auto space-y-3">
              <p className="text-xs font-medium text-[#a5b4fc]">
                Current Chapter · {activeChapter?.title ?? lecture.chapters[0]?.title}
              </p>
              <h3 className="max-w-2xl text-lg font-semibold text-white sm:text-2xl">
                {lecture.title}
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                {lecture.summary}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {lecture.keyConcepts.map((concept) => (
                  <span
                    key={concept}
                    className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-xs font-medium text-zinc-300"
                  >
                    {concept}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00E5FF] px-4 py-2 text-xs font-semibold text-[#0a0a0c]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? "Pause Timer" : "Start Timer"}</span>
              </button>
              {embedError && isOnline && (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEmbedError(false);
                      setPlayerMode("youtube");
                    }}
                    className="text-xs font-medium text-[#00E5FF] underline hover:text-white"
                  >
                    Retry Video Player
                  </button>
                  <a
                    href={`https://www.youtube.com/watch?v=${lecture.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-zinc-400 underline hover:text-white"
                  >
                    Open on YouTube
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Auto-Next Overlay Prompt */}
        {autoNextCountdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-md">
            <div className="glass-panel-strong max-w-sm rounded-2xl border-[#00E5FF]/40 p-6 text-center">
              <p className="text-xs font-medium text-[#00E5FF]">Up Next</p>
              <p className="mt-2 text-base font-semibold text-white">
                Starting next lesson in {autoNextCountdown}s
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAutoNextCountdown(null);
                    onLectureEnded();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00E5FF] px-3.5 py-2 text-xs font-semibold text-[#0a0a0c]"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  <span>Play Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAutoNextCountdown(null)}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-xs text-zinc-300 hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Custom Precision Transport & Chapter Scrubber */}
      <div className="glass-panel rounded-2xl p-3.5 sm:p-4 space-y-3">
        {/* Chapter Marker Scrubber */}
        <div className="space-y-1.5">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Lecture progress scrubber"
            aria-valuemin={0}
            aria-valuemax={duration}
            aria-valuenow={Math.floor(currentTime)}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              seekTo(ratio * duration);
            }}
            className="group relative h-2.5 w-full cursor-pointer rounded-full bg-white/[0.08]"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00E5FF] to-[#6366F1] transition-all"
              style={{ width: `${progressPct}%` }}
            />
            {lecture.chapters.map((ch) => {
              const leftPct = duration > 0 ? (ch.startSeconds / duration) * 100 : 0;
              return (
                <span
                  key={ch.id}
                  title={`${formatDuration(ch.startSeconds)} — ${ch.title}`}
                  style={{ left: `${leftPct}%` }}
                  className="absolute top-0 h-full w-0.5 bg-[#0a0a0c]"
                />
              );
            })}
          </div>

          <div className="flex items-center justify-between font-mono text-[11px] text-zinc-400">
            <span>
              {formatDuration(currentTime)} / {formatDuration(duration)}
            </span>
            <span className="truncate pl-4 text-zinc-300">
              {activeChapter ? `Chapter: ${activeChapter.title}` : lecture.title}
            </span>
          </div>
        </div>

        {/* Transport & Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#00E5FF] text-[#0a0a0c] transition-opacity hover:opacity-90"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => seekTo(currentTime - 15)}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 font-mono text-[11px] text-zinc-300 hover:border-white/20 hover:text-white"
              title="Rewind 15s"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>15s</span>
            </button>
            <button
              type="button"
              onClick={() => seekTo(currentTime + 15)}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 font-mono text-[11px] text-zinc-300 hover:border-white/20 hover:text-white"
              title="Forward 15s"
            >
              <span>15s</span>
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            {hasNextLecture && (
              <button
                type="button"
                onClick={onLectureEnded}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] px-2.5 font-mono text-[11px] text-zinc-300 hover:border-[#00E5FF]/40 hover:text-[#00E5FF]"
                title="Skip to next lecture"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Next</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Variable Speed Selector (1x, 1.25x, 1.5x, 2x) */}
            <div className="inline-flex items-center rounded-xl border border-white/[0.08] bg-[#0d0d11] p-0.5">
              <FastForward className="ml-2 mr-1 h-3.5 w-3.5 text-zinc-500" />
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onSpeedChange(spd)}
                  className={`rounded-lg px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                    playbackSpeed === spd
                      ? "bg-[#6366F1]/30 text-[#c7d2fe]"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onAutoNextToggle}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                autoNext
                  ? "border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#00E5FF]"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-400"
              }`}
              title="Automatically play the next lesson when this one finishes"
            >
              <Sparkles className="h-3 w-3" />
              <span>Auto-Play</span>
            </button>

            <button
              type="button"
              onClick={onMinimalModeToggle}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                minimalMode
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-white/[0.08] bg-white/[0.03] text-zinc-400"
              }`}
              title="Hide extra YouTube controls and overlays"
            >
              <Shield className="h-3 w-3" />
              <span>Clean Player</span>
            </button>
          </div>
        </div>

        {/* Clickable Chapter Markers */}
        <div className="flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
          {lecture.chapters.map((chapter) => {
            const isActive = activeChapter?.id === chapter.id;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => seekTo(chapter.startSeconds)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-all ${
                  isActive
                    ? "border-[#00E5FF]/45 bg-[#00E5FF]/12 text-[#00E5FF]"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-100"
                }`}
              >
                <span className="text-[#a5b4fc]">{formatDuration(chapter.startSeconds)}</span>
                <span>{chapter.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
