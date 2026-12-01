"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  Award,
  BookOpen,
  ChevronDown,
  Crown,
  Download,
  Loader2,
  LogOut,
  Play,
  Plus,
  Settings,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useMyTube } from "@/context/MyTubeProvider";
import { ImportPlaylistModal } from "@/components/import/ImportPlaylistModal";
import { ProUpgradeModal } from "@/components/pro/ProUpgradeModal";

interface AppShellProps {
  children: React.ReactNode;
  hideChrome?: boolean;
}

const NAV_ITEMS = [
  { href: "/", label: "Courses", icon: BookOpen },
  { href: "/vault", label: "Downloads", icon: Download },
  { href: "/roadmap", label: "My Progress", icon: Award },
];

function GoogleMark() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3.02c-1.07.72-2.45 1.15-4.05 1.15-3.11 0-5.75-2.1-6.69-4.92H1.3v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.31 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4.01-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.3 6.6l4.01 3.1C6.25 6.87 8.89 4.77 12 4.77z"
      />
    </svg>
  );
}

export function AppShell({ children, hideChrome = false }: AppShellProps) {
  const pathname = usePathname();
  const {
    hydrated,
    user,
    isPro,
    isAdmin,
    runsRemaining,
    dailyRunsLimit,
    setProModalOpen,
    systemNotice,
    setSystemNotice,
    isAuthLoading,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
    telemetry,
    platformStatus,
    vault,
    setImportModalOpen,
  } = useMyTube();

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);

  const downloadedCount = hydrated
    ? Object.values(vault).filter((v) => v.status === "downloaded").length
    : 0;
  const activeDownloadsCount = hydrated
    ? Object.values(vault).filter(
        (v) => v.status === "downloading" || v.status === "queued",
      ).length
    : 0;
  const totalHours = hydrated ? (telemetry.totalStudySeconds / 3600).toFixed(1) : "0.0";

  return (
    <div
      className={`h-full overflow-y-auto flex flex-col bg-[#0a0a0c] text-[#f4f4f6] ${
        hideChrome ? "" : "pb-20 md:pb-0"
      }`}
    >
      {!hideChrome && (
        <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0a0a0c]/85 backdrop-blur-xl">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
            <div className="flex items-center gap-6">
              <Link href="/" className="group flex items-center gap-3">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 shadow-[0_0_20px_rgba(0,229,255,0.16)] transition-transform group-hover:scale-105">
                  <Play className="h-4 w-4 fill-[#00E5FF] text-[#00E5FF]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold tracking-tight text-white">
                      MyTube
                    </span>
                    <span className="hidden rounded-full border border-[#6366F1]/35 bg-[#6366F1]/15 px-2 py-0.5 text-[11px] font-medium text-[#c7d2fe] sm:inline-block">
                      Focus Mode
                    </span>
                  </div>
                  <p className="hidden text-[11px] text-zinc-400 sm:block">
                    Focused Video Learning
                  </p>
                </div>
              </Link>

              <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/" || pathname.startsWith("/watch")
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-all ${
                        active
                          ? "border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF] shadow-[0_0_14px_rgba(0,229,255,0.12)]"
                          : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                      {item.href === "/vault" && downloadedCount > 0 && (
                        <span className="rounded-full bg-[#6366F1]/25 px-1.5 py-0.2 text-[11px] font-medium text-[#c7d2fe]">
                          {downloadedCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/10 px-3 py-1.5 text-xs font-medium text-[#00E5FF] transition-all hover:bg-[#00E5FF]/20 sm:min-h-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add Playlist</span>
                <span className="sm:hidden">Add</span>
              </button>

              <div
                className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-zinc-300 lg:flex"
                title="Total hours watched"
              >
                <span>{totalHours}h watched</span>
              </div>

              <div
                className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium sm:flex"
                title={
                  platformStatus.isNative
                    ? "Saved directly on your Android device"
                    : "Saved locally in your browser"
                }
              >
                {hydrated && !platformStatus.connected ? (
                  <>
                    <WifiOff className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-300">Offline</span>
                  </>
                ) : (
                  <>
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-zinc-300">
                      {activeDownloadsCount > 0 ? "Saving to Device..." : "Online"}
                    </span>
                  </>
                )}
                {platformStatus.isNative && (
                  <>
                    <span className="mx-1 text-zinc-600">|</span>
                    <Smartphone className="h-3.5 w-3.5 text-[#6366F1]" />
                    <span className="hidden text-zinc-400 lg:inline">Android</span>
                  </>
                )}
              </div>

              {/* Optional Google Account Controls */}
              {hydrated && user ? (
                <div ref={accountMenuRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={accountMenuOpen}
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] py-1 pl-1.5 pr-2 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] sm:min-h-0"
                  >
                    {user.avatar && !avatarFailed ? (
                      <Image
                        src={user.avatar}
                        alt={user.name}
                        width={22}
                        height={22}
                        onError={() => setAvatarFailed(true)}
                        className="h-5.5 w-5.5 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-[#6366F1]/30 text-[11px] font-semibold text-[#c7d2fe]">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="hidden max-w-[110px] truncate md:inline">
                      {user.name.split(" ")[0]}
                    </span>
                    <span
                      className={`hidden rounded-full px-1.5 py-0.5 text-[10px] font-semibold sm:inline-block ${
                        isPro
                          ? "border border-[#00E5FF]/40 bg-[#00E5FF]/15 text-[#00E5FF]"
                          : "border border-white/[0.1] bg-white/[0.06] text-zinc-300"
                      }`}
                    >
                      {isPro ? "Pro" : "Free"}
                    </span>
                    <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                  </button>

                  {accountMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Account menu"
                      className="glass-panel-strong absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-white/[0.12] bg-[#101016] p-3 shadow-[0_18px_48px_rgba(0,0,0,0.85)]"
                    >
                      <div className="border-b border-white/[0.08] pb-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-xs font-semibold text-white">
                            {user.name}
                          </p>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isPro
                                ? "border border-[#00E5FF]/40 bg-[#00E5FF]/15 text-[#00E5FF]"
                                : "border border-white/[0.1] bg-white/[0.06] text-zinc-300"
                            }`}
                          >
                            {isPro ? "Pro" : "Free"}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                          {user.email}
                        </p>
                        {!isPro && (
                          <p className="mt-1.5 text-[11px] text-zinc-400">
                            Code runs today:{" "}
                            <span className="font-medium text-zinc-200">
                              {runsRemaining}/{dailyRunsLimit} left
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="mt-2 space-y-1">
                        {!isPro && (
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              setProModalOpen(true);
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2.5 py-2 text-left text-xs font-semibold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20"
                          >
                            <span className="flex items-center gap-1.5">
                              <Crown className="h-3.5 w-3.5" />
                              <span>Upgrade to Pro</span>
                            </span>
                            <span className="text-[10px] text-zinc-200">599 PKR</span>
                          </button>
                        )}

                        {isAdmin && (
                          <Link
                            href="/admin"
                            role="menuitem"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-[#00E5FF]"
                          >
                            <Settings className="h-3.5 w-3.5 text-[#00E5FF]" />
                            <span>Admin</span>
                          </Link>
                        )}

                        <button
                          type="button"
                          role="menuitem"
                          disabled={isAuthLoading}
                          onClick={() => {
                            setAccountMenuOpen(false);
                            void signOutUser();
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                        >
                          <LogOut className="h-3.5 w-3.5 text-zinc-400" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isAuthLoading}
                  onClick={() => void signInWithGoogle()}
                  title="Optional — continue as guest or sign in with Google"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-all hover:border-white/25 hover:bg-white/[0.08] disabled:opacity-50 sm:min-h-0"
                >
                  {isAuthLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00E5FF]" />
                  ) : (
                    <GoogleMark />
                  )}
                  <span className="hidden sm:inline">Sign in with Google</span>
                  <span className="sm:hidden">Sign in</span>
                </button>
              )}
            </div>
          </div>

          {hydrated && systemNotice && (
            <div className="border-t border-white/[0.08] bg-white/[0.03] px-4 py-2 text-xs text-zinc-300">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:px-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  <span>{systemNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSystemNotice(null)}
                  aria-label="Dismiss notice"
                  className="rounded p-0.5 text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {hydrated && authError && (
            <div className="border-t border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>{authError}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearAuthError}
                    className="rounded-md border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/20"
                  >
                    Continue as Guest
                  </button>
                  <button
                    type="button"
                    onClick={clearAuthError}
                    aria-label="Dismiss notice"
                    className="rounded p-0.5 text-amber-300 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </header>
      )}

      <main
        className={
          hideChrome
            ? "w-full flex-1"
            : "mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8"
        }
      >
        {children}
      </main>

      {/* Mobile-first bottom navigation bar */}
      {!hideChrome && (
        <nav
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-white/[0.08] bg-[#0a0a0c]/95 backdrop-blur-xl md:hidden"
          aria-label="Mobile Navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/" || pathname.startsWith("/watch")
                : pathname.startsWith(item.href);
            return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                    active ? "text-[#00E5FF]" : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <ImportPlaylistModal />
      <ProUpgradeModal />
    </div>
  );
}
