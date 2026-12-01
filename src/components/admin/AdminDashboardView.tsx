"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useMyTube } from "@/context/MyTubeProvider";
import { fetchYouTubePlaylist } from "@/lib/import/playlistImporter";
import {
  approvePaymentRequest,
  authenticateDirectAdmin,
  extendUserProBy30Days,
  fetchAdminDashboardData,
  getSignedReceiptUrl,
  loadDirectAdminSession,
  rejectPaymentRequest,
  revokeUserPro,
  saveDirectAdminSession,
} from "@/lib/supabase/admin";
import {
  getSupabaseClient,
  isProExpired,
  resolvePlanFromAmount,
} from "@/lib/supabase/client";
import {
  COURSE_CATEGORY_OPTIONS,
  adminAddPlaylist,
  adminDeletePlaylist,
  adminUpdatePlaylist,
  buildPlaylistThumbnailUrl,
  fetchAllPlaylistsForAdmin,
  parseYouTubePlaylistId,
} from "@/lib/supabase/courses";
import { getSanitizedErrorMessage } from "@/lib/utils/formatError";
import type {
  CoursePlaylistRecord,
  PaymentRequestRecord,
  PaymentRequestStatus,
  UserProfile,
} from "@/types/mytube";

function ReceiptThumbnail({
  url,
  trid,
  onExpand,
}: {
  url: string;
  trid: string;
  onExpand: (resolvedUrl: string) => void;
}) {
  const [resolvedUrl, setResolvedUrl] = useState(url);
  const [failed, setFailed] = useState(false);

  const handleImgError = async () => {
    if (resolvedUrl === url) {
      const signed = await getSignedReceiptUrl(url);
      if (signed) {
        setResolvedUrl(signed);
        return;
      }
    }
    setFailed(true);
  };

  if (!url || failed) {
    return (
      <div className="flex h-12 w-16 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-500">
        <ImageIcon className="h-4 w-4" />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onExpand(resolvedUrl)}
      title="Click to inspect receipt screenshot"
      className="group relative h-12 w-16 overflow-hidden rounded-lg border border-white/[0.12] bg-[#08080b] transition-all hover:border-[#00E5FF]/60"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedUrl}
        alt={`Receipt for ${trid}`}
        onError={() => void handleImgError()}
        className="h-full w-full object-cover transition-transform group-hover:scale-105"
      />
    </button>
  );
}

function StatusBadge({ status }: { status: PaymentRequestStatus }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        <span>approved</span>
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/35 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
        <XCircle className="h-3 w-3" />
        <span>rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
      <Clock className="h-3 w-3" />
      <span>pending</span>
    </span>
  );
}

export function AdminDashboardView() {
  const router = useRouter();
  const {
    hydrated,
    user,
    isAdmin,
    setSystemNotice,
    refreshUserProfile,
    refreshDynamicCourses,
    signInWithGoogle,
  } = useMyTube();

  const [directAdminReady, setDirectAdminReady] = useState(false);
  const [directAdminActive, setDirectAdminActive] = useState(false);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "approvals" | "subscribers" | "courses"
  >("approvals");
  const [statusFilter, setStatusFilter] = useState<"all" | PaymentRequestStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [paymentRequests, setPaymentRequests] = useState<PaymentRequestRecord[]>([]);
  const [coursePlaylists, setCoursePlaylists] = useState<CoursePlaylistRecord[]>([]);
  const [nowMs, setNowMs] = useState<number>(0);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Manage Courses / Playlists Form State
  const [playlistInput, setPlaylistInput] = useState("");
  const [playlistTitle, setPlaylistTitle] = useState("");
  const [playlistCategory, setPlaylistCategory] = useState<string>(
    COURSE_CATEGORY_OPTIONS[0],
  );
  const [playlistDescription, setPlaylistDescription] = useState("");
  const [playlistThumbUrl, setPlaylistThumbUrl] = useState("");
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [savingPlaylist, setSavingPlaylist] = useState(false);
  const [playlistScopeFilter, setPlaylistScopeFilter] = useState<"global" | "all">(
    "global",
  );
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editCourseTitle, setEditCourseTitle] = useState("");
  const [editCourseCategory, setEditCourseCategory] = useState<string>(
    COURSE_CATEGORY_OPTIONS[0],
  );
  const [deleteCourseTarget, setDeleteCourseTarget] =
    useState<CoursePlaylistRecord | null>(null);

  useEffect(() => {
    let active = true;
    async function initDirectSession() {
      const saved = loadDirectAdminSession();
      if (!active) return;
      setDirectAdminActive(saved);
      setDirectAdminReady(true);
    }
    void initDirectSession();
    return () => {
      active = false;
    };
  }, []);

  const hasAdminAccess = isAdmin || directAdminActive;

  useEffect(() => {
    if (!hydrated || !directAdminReady) return;
    if (user && !hasAdminAccess) {
      setSystemNotice("Admin console access is restricted.");
      router.replace("/");
    }
  }, [hydrated, directAdminReady, user, hasAdminAccess, router, setSystemNotice]);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [res, playlistsRes] = await Promise.all([
        fetchAdminDashboardData(),
        fetchAllPlaylistsForAdmin("all"),
      ]);
      setProfiles(res.profiles);
      setPaymentRequests(res.paymentRequests);
      setCoursePlaylists(playlistsRes.playlists);
      setNowMs(Date.now());
      const combinedErr = res.error ?? playlistsRes.error;
      setDataError(
        combinedErr
          ? getSanitizedErrorMessage(combinedErr, "Unable to load data. Please retry.")
          : null,
      );
    } catch (err) {
      setDataError(
        getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated || !directAdminReady || !hasAdminAccess) return;
    let active = true;
    async function runLoad() {
      try {
        const [res, playlistsRes] = await Promise.all([
          fetchAdminDashboardData(),
          fetchAllPlaylistsForAdmin("all"),
        ]);
        if (!active) return;
        setProfiles(res.profiles);
        setPaymentRequests(res.paymentRequests);
        setCoursePlaylists(playlistsRes.playlists);
        setNowMs(Date.now());
        const combinedErr = res.error ?? playlistsRes.error;
        setDataError(
          combinedErr
            ? getSanitizedErrorMessage(combinedErr, "Unable to load data. Please retry.")
            : null,
        );
      } catch (err) {
        if (!active) return;
        setDataError(
          getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
        );
      } finally {
        if (active) setLoadingData(false);
      }
    }
    void runLoad();

    const refreshOnFocus = () => {
      if (document.visibilityState === "visible") {
        void runLoad();
      }
    };
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnFocus);

    const supabase = getSupabaseClient();
    const channel = supabase
      ? supabase
          .channel("admin-payment-requests-live")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "payment_requests" },
            () => {
              void runLoad();
            },
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "profiles" },
            () => {
              void runLoad();
            },
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnFocus);
      if (supabase && channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [hydrated, directAdminReady, hasAdminAccess]);

  useEffect(() => {
    if (!lightboxUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxUrl(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxUrl]);

  const handleDirectLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginPending(true);
    try {
      const res = await authenticateDirectAdmin(loginEmail, loginPassword);
      if (!res.ok) {
        setLoginError(res.error);
        return;
      }
      setDirectAdminActive(true);
      setLoginPassword("");
    } finally {
      setLoginPending(false);
    }
  };

  const handleLockAdmin = () => {
    saveDirectAdminSession(false);
    setDirectAdminActive(false);
    if (!isAdmin) {
      router.push("/");
    }
  };

  const handleApprove = async (req: PaymentRequestRecord) => {
    setBusyId(req.id);
    setActionMsg(null);
    try {
      const res = await approvePaymentRequest(req);
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to load data. Please retry."),
        );
        return;
      }
      const plan = resolvePlanFromAmount(req.amount);
      setActionMsg(
        `Approved & Activated ${plan.label} for ${req.user_email} (TRID: ${req.trid}).`,
      );
      await Promise.all([loadData(), refreshUserProfile()]);
    } catch (err) {
      setDataError(
        getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (reqId: string) => {
    setBusyId(reqId);
    setActionMsg(null);
    try {
      const res = await rejectPaymentRequest(reqId, rejectNote);
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to load data. Please retry."),
        );
        return;
      }
      setRejectTargetId(null);
      setRejectNote("");
      setActionMsg("Payment request marked as rejected.");
      await loadData();
    } catch (err) {
      setDataError(
        getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleExtend30Days = async (profile: UserProfile) => {
    setBusyId(profile.id);
    setActionMsg(null);
    try {
      const res = await extendUserProBy30Days(profile);
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to load data. Please retry."),
        );
        return;
      }
      setActionMsg(`Extended Pro by +30 days for ${profile.email}.`);
      await Promise.all([loadData(), refreshUserProfile()]);
    } catch (err) {
      setDataError(
        getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokePro = async (profile: UserProfile) => {
    setBusyId(profile.id);
    setActionMsg(null);
    try {
      const res = await revokeUserPro(profile.id);
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to load data. Please retry."),
        );
        return;
      }
      setActionMsg(`Revoked Pro status for ${profile.email}.`);
      await Promise.all([loadData(), refreshUserProfile()]);
    } catch (err) {
      setDataError(
        getSanitizedErrorMessage(err, "Unable to load data. Please retry."),
      );
    } finally {
      setBusyId(null);
    }
  };

  const analytics = useMemo(() => {
    const totalUsers = profiles.length;
    const activePro = profiles.filter((p) => p.is_pro && !isProExpired(p)).length;
    const pendingCount = paymentRequests.filter((r) => r.status === "pending").length;
    const approvedCount = paymentRequests.filter((r) => r.status === "approved").length;
    const estimatedRevenue = approvedCount * 599;
    return {
      totalUsers,
      activePro,
      pendingCount,
      estimatedRevenue,
    };
  }, [profiles, paymentRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return paymentRequests.filter((req) => {
      if (statusFilter !== "all" && req.status !== statusFilter) return false;
      if (!q) return true;
      return (
        req.user_email.toLowerCase().includes(q) ||
        req.trid.toLowerCase().includes(q)
      );
    });
  }, [paymentRequests, statusFilter, searchQuery]);

  const proSubscribers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles.filter((p) => {
      if (!p.is_pro) return false;
      if (!q) return true;
      return p.email.toLowerCase().includes(q);
    });
  }, [profiles, searchQuery]);

  const filteredPlaylists = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return coursePlaylists.filter((pl) => {
      if (playlistScopeFilter === "global" && !pl.is_global) return false;
      if (!q) return true;
      return (
        pl.title.toLowerCase().includes(q) ||
        pl.category.toLowerCase().includes(q) ||
        pl.playlist_id.toLowerCase().includes(q)
      );
    });
  }, [coursePlaylists, playlistScopeFilter, searchQuery]);

  const parsedPlaylistId = useMemo(
    () => parseYouTubePlaylistId(playlistInput),
    [playlistInput],
  );

  const previewThumbnailUrl = useMemo(
    () => buildPlaylistThumbnailUrl(playlistInput, playlistThumbUrl),
    [playlistInput, playlistThumbUrl],
  );

  const handleAutoFetchPlaylistMeta = async () => {
    if (!parsedPlaylistId || fetchingMeta) return;
    setFetchingMeta(true);
    setDataError(null);
    try {
      const fetched = await fetchYouTubePlaylist(parsedPlaylistId);
      if (fetched.ok) {
        if (!playlistTitle.trim() && fetched.data.title) {
          setPlaylistTitle(fetched.data.title);
        }
        const firstVid = fetched.data.items[0]?.youtubeId;
        if (firstVid && !playlistThumbUrl.trim()) {
          setPlaylistThumbUrl(
            `https://img.youtube.com/vi/${firstVid}/hqdefault.jpg`,
          );
        } else if (fetched.data.thumbnailUrl && !playlistThumbUrl.trim()) {
          setPlaylistThumbUrl(fetched.data.thumbnailUrl);
        }
        setActionMsg(`Fetched playlist info (${fetched.data.items.length} videos detected).`);
      } else {
        setActionMsg("Playlist ID parsed. Fill in title & category to save.");
      }
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleAddPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPlaylist) return;
    setSavingPlaylist(true);
    setDataError(null);
    setActionMsg(null);
    try {
      const res = await adminAddPlaylist({
        playlist_id: playlistInput,
        title: playlistTitle,
        description: playlistDescription,
        category: playlistCategory,
        thumbnail_url: playlistThumbUrl || previewThumbnailUrl,
        adminUserId: user?.uid ?? null,
      });
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to add playlist. Please retry."),
        );
        return;
      }
      setPlaylistInput("");
      setPlaylistTitle("");
      setPlaylistDescription("");
      setPlaylistThumbUrl("");
      setActionMsg(`Added "${res.playlist.title}" to the live course feed.`);
      await Promise.all([loadData(), refreshDynamicCourses()]);
    } finally {
      setSavingPlaylist(false);
    }
  };

  const handleTogglePlaylistVisibility = async (pl: CoursePlaylistRecord) => {
    setBusyId(pl.id);
    setDataError(null);
    setActionMsg(null);
    try {
      const nextActive = !pl.is_active;
      const res = await adminUpdatePlaylist(pl.id, { is_active: nextActive });
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to update visibility. Please retry."),
        );
        return;
      }
      setActionMsg(
        nextActive
          ? `"${pl.title}" is now visible on the Home feed.`
          : `"${pl.title}" is now hidden from the Home feed.`,
      );
      await Promise.all([loadData(), refreshDynamicCourses()]);
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeletePlaylist = async () => {
    if (!deleteCourseTarget) return;
    const target = deleteCourseTarget;
    setBusyId(target.id);
    setDataError(null);
    setActionMsg(null);
    try {
      const res = await adminDeletePlaylist(target.id);
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to delete playlist. Please retry."),
        );
        return;
      }
      setDeleteCourseTarget(null);
      setActionMsg(`Deleted playlist "${target.title}".`);
      await Promise.all([loadData(), refreshDynamicCourses()]);
    } finally {
      setBusyId(null);
    }
  };

  const handleStartEditPlaylist = (pl: CoursePlaylistRecord) => {
    setEditingCourseId(pl.id);
    setEditCourseTitle(pl.title);
    setEditCourseCategory(pl.category);
  };

  const handleSavePlaylistEdit = async (plId: string) => {
    const trimmed = editCourseTitle.trim();
    if (!trimmed) return;
    setBusyId(plId);
    setDataError(null);
    setActionMsg(null);
    try {
      const res = await adminUpdatePlaylist(plId, {
        title: trimmed,
        category: editCourseCategory,
      });
      if (!res.ok) {
        setDataError(
          getSanitizedErrorMessage(res.error, "Unable to update course. Please retry."),
        );
        return;
      }
      setEditingCourseId(null);
      setActionMsg(`Updated course "${trimmed}".`);
      await Promise.all([loadData(), refreshDynamicCourses()]);
    } finally {
      setBusyId(null);
    }
  };

  if (!hydrated || !directAdminReady) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#00E5FF]" />
      </div>
    );
  }

  if (user && !hasAdminAccess) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
        <Lock className="h-8 w-8 text-zinc-500" />
        <p className="text-sm text-zinc-400">Redirecting to MyTube courses...</p>
      </div>
    );
  }

  if (!hasAdminAccess) {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="glass-panel-strong rounded-2xl border border-white/[0.1] bg-[#0e0e13] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">MyTube Admin Access</h1>
              <p className="text-xs text-zinc-400">
                Sign in with admin credentials or authorized Google account
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleDirectLogin(e)} className="mt-5 space-y-3.5">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-zinc-300"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="aonabbas7214512@gmail.com"
                className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-zinc-300"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
              />
            </div>

            {loginError && (
              <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loginPending}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-[#0a0a0c] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {loginPending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span>Unlock Admin Dashboard</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between border-t border-white/[0.08] pt-4 text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Courses</span>
            </Link>

            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="font-medium text-[#00E5FF] hover:underline"
            >
              Use Google OAuth
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#00E5FF]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">Admin Console</h1>
              <span className="rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2 py-0.5 text-[10px] font-semibold text-[#00E5FF]">
                MyTube Pro Ops
              </span>
            </div>
            <p className="text-xs text-zinc-400">
              Review payment screenshots, verify TRIDs, and manage Pro memberships
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loadingData}
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/[0.08] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {directAdminActive && (
            <button
              type="button"
              onClick={handleLockAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-300 hover:border-red-500/35 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Lock Console</span>
            </button>
          )}
        </div>
      </div>

      {/* Analytics Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Registered Users</span>
            <Users className="h-4 w-4 text-[#00E5FF]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{analytics.totalUsers}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Synced profiles</p>
        </div>

        <div className="glass-panel rounded-2xl border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Active Pro</span>
            <Crown className="h-4 w-4 text-[#6366F1]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-white">{analytics.activePro}</p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Current subscribers</p>
        </div>

        <div className="glass-panel rounded-2xl border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Pending Requests</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-200">
            {analytics.pendingCount}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Awaiting review</p>
        </div>

        <div className="glass-panel rounded-2xl border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Est. Monthly Revenue</span>
            <TrendingUp className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {analytics.estimatedRevenue.toLocaleString()} PKR
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">Approved × 599 PKR</p>
        </div>
      </div>

      {/* Notices & Errors */}
      {directAdminActive && !isAdmin && !loadingData && paymentRequests.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-4 py-2.5 text-xs text-[#cffafe]">
          <span>
            Signed in with local admin password. If Supabase RLS restricts rows to Google-authenticated admins, connect your Admin Google account.
          </span>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="rounded-lg border border-[#00E5FF]/40 bg-[#00E5FF]/15 px-3 py-1 font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/25"
          >
            Connect Admin Google
          </button>
        </div>
      )}

      {dataError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1">
            <p className="font-semibold">Sync Notice</p>
            <p className="mt-0.5 text-amber-100/90">{dataError}</p>
          </div>
        </div>
      )}

      {actionMsg && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span>{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="text-emerald-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0e0e13] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("approvals")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "approvals"
                ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Payment Approvals</span>
            {analytics.pendingCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-semibold text-amber-200">
                {analytics.pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("subscribers")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "subscribers"
                ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Subscribers ({proSubscribers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("courses")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
              activeTab === "courses"
                ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>📚 Manage Courses / Playlists ({coursePlaylists.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "approvals" && (
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0e0e13] p-1 text-[11px]">
              {(["all", "pending", "approved", "rejected"] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`rounded-lg px-2.5 py-1 font-medium capitalize transition-colors ${
                    statusFilter === status
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "approvals"
                  ? "Filter email or TRID..."
                  : activeTab === "subscribers"
                    ? "Filter subscriber email..."
                    : "Filter title, category, or ID..."
              }
              className="rounded-xl border border-white/[0.1] bg-[#0e0e13] py-2 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Payment Approvals Table */}
      {activeTab === "approvals" ? (
        <div className="glass-panel overflow-hidden rounded-2xl border border-white/[0.08]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="px-4 py-3">User Email</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">TRID</th>
                  <th className="px-4 py-3">Screenshot</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-zinc-500">
                      {loadingData
                        ? "Loading payment requests..."
                        : "No payment verification requests found."}
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const isBusy = busyId === req.id;
                    const isRejecting = rejectTargetId === req.id;
                    const plan = resolvePlanFromAmount(req.amount);
                    return (
                      <tr key={req.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <p className="font-medium text-white">{req.user_email}</p>
                          <p className="font-mono text-[10px] text-zinc-500">
                            {req.user_id ? `UID: ${req.user_id.slice(0, 8)}…` : "Guest submission"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-zinc-100">{plan.label}</p>
                          <p className="text-[11px] text-zinc-400">
                            {plan.amount.toLocaleString()} PKR
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md border border-white/[0.1] bg-[#08080b] px-2 py-1 font-mono text-[11px] text-[#00E5FF]">
                            {req.trid}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <ReceiptThumbnail
                            url={req.screenshot_url}
                            trid={req.trid}
                            onExpand={(resolved) => setLightboxUrl(resolved)}
                          />
                        </td>
                        <td className="px-4 py-3 text-zinc-400">
                          {new Date(req.created_at).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={req.status} />
                          {req.admin_note && (
                            <p className="mt-1 max-w-[180px] truncate text-[10px] text-zinc-400">
                              Note: {req.admin_note}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isRejecting ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              <input
                                type="text"
                                value={rejectNote}
                                onChange={(e) => setRejectNote(e.target.value)}
                                placeholder="Optional rejection note"
                                className="w-40 rounded-lg border border-white/[0.12] bg-[#08080b] px-2.5 py-1 text-[11px] text-white placeholder:text-zinc-500 focus:border-red-400 focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleConfirmReject(req.id)}
                                className="rounded-lg bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/30 disabled:opacity-50"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTargetId(null);
                                  setRejectNote("");
                                }}
                                className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-2">
                              {req.status !== "approved" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleApprove(req)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/25 disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="h-3 w-3" />
                                  )}
                                  <span>Approve &amp; Activate Plan</span>
                                </button>
                              )}
                              {req.status !== "rejected" && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setRejectTargetId(req.id);
                                    setRejectNote("");
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                                >
                                  <XCircle className="h-3 w-3" />
                                  <span>Reject</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === "subscribers" ? (
        /* Pro Subscribers Management Tab */
        <div className="glass-panel overflow-hidden rounded-2xl border border-white/[0.08]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <th className="px-4 py-3">Subscriber Email</th>
                  <th className="px-4 py-3">Expires / Status</th>
                  <th className="px-4 py-3">Days Remaining</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {proSubscribers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-zinc-500">
                      {loadingData
                        ? "Loading subscribers..."
                        : "No active Pro subscribers found."}
                    </td>
                  </tr>
                ) : (
                  proSubscribers.map((sub) => {
                    const isBusy = busyId === sub.id;
                    const expiryMs = sub.pro_expires_at
                      ? Date.parse(sub.pro_expires_at)
                      : Number.NaN;
                    const expired =
                      !Number.isNaN(expiryMs) && nowMs > 0 && expiryMs <= nowMs;
                    const daysRemaining =
                      Number.isNaN(expiryMs) || nowMs <= 0
                        ? null
                        : Math.max(0, Math.ceil((expiryMs - nowMs) / 86400000));

                    return (
                      <tr key={sub.id} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Crown className="h-3.5 w-3.5 text-[#00E5FF]" />
                            <div>
                              <p className="font-medium text-white">{sub.email}</p>
                              <p className="font-mono text-[10px] text-zinc-500">
                                {sub.id.slice(0, 12)}…
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-zinc-300">
                          {sub.pro_expires_at ? (
                            <span>
                              {new Date(sub.pro_expires_at).toLocaleDateString()}
                            </span>
                          ) : (
                            <span className="text-zinc-500">No expiry date set</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {expired ? (
                            <span className="rounded-full border border-red-500/35 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
                              Expired
                            </span>
                          ) : daysRemaining !== null ? (
                            <span className="rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#00E5FF]">
                              {daysRemaining} days left
                            </span>
                          ) : (
                            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleExtend30Days(sub)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20 disabled:opacity-50"
                            >
                              <CalendarPlus className="h-3 w-3" />
                              <span>+30 Days Extend</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRevokePro(sub)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                            >
                              <XCircle className="h-3 w-3" />
                              <span>Revoke Pro</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Manage Courses / Playlists Tab */
        <div className="space-y-6">
          {/* Add New Course / Playlist Form */}
          <form
            onSubmit={(e) => void handleAddPlaylist(e)}
            className="glass-panel rounded-2xl border border-white/[0.08] p-5"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Add New Course / Playlist
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#00E5FF]">
                    🌐 Global (Visible to all users)
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Paste a YouTube playlist URL or ID to publish it globally on the Home feed.
                </p>
              </div>
              {parsedPlaylistId && (
                <span className="rounded-full border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-2.5 py-1 font-mono text-[11px] text-[#00E5FF]">
                  ID: {parsedPlaylistId}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="space-y-3 lg:col-span-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admin-playlist-url"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      YouTube Playlist URL or ID
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="admin-playlist-url"
                        type="text"
                        required
                        value={playlistInput}
                        onChange={(e) => setPlaylistInput(e.target.value)}
                        placeholder="https://www.youtube.com/playlist?list=PL... or PL..."
                        className="w-full flex-1 rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!parsedPlaylistId || fetchingMeta}
                        onClick={() => void handleAutoFetchPlaylistMeta()}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#00E5FF]/35 bg-[#00E5FF]/10 px-3 py-2 text-xs font-medium text-[#00E5FF] transition-colors hover:bg-[#00E5FF]/20 disabled:opacity-40"
                        title="Auto-detect title and thumbnail from playlist"
                      >
                        {fetchingMeta ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden sm:inline">Auto-Fill</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-playlist-title"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Course Title
                    </label>
                    <input
                      id="admin-playlist-title"
                      type="text"
                      required
                      value={playlistTitle}
                      onChange={(e) => setPlaylistTitle(e.target.value)}
                      placeholder="e.g. Modern React & TypeScript Mastery"
                      className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-playlist-category"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Category
                    </label>
                    <select
                      id="admin-playlist-category"
                      value={playlistCategory}
                      onChange={(e) => setPlaylistCategory(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3 py-2 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                    >
                      {COURSE_CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admin-playlist-thumb"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Thumbnail URL (optional — auto-generated if blank)
                    </label>
                    <input
                      id="admin-playlist-thumb"
                      type="url"
                      value={playlistThumbUrl}
                      onChange={(e) => setPlaylistThumbUrl(e.target.value)}
                      placeholder={previewThumbnailUrl}
                      className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="admin-playlist-desc"
                      className="block text-[11px] font-medium text-zinc-300"
                    >
                      Short Description (optional)
                    </label>
                    <input
                      id="admin-playlist-desc"
                      type="text"
                      value={playlistDescription}
                      onChange={(e) => setPlaylistDescription(e.target.value)}
                      placeholder="Key concepts, outcomes, or curriculum focus..."
                      className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#08080b] px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#00E5FF] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Thumbnail Preview + Submit */}
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#08080b] p-3.5">
                <div>
                  <p className="mb-2 text-[11px] font-medium text-zinc-400">
                    Thumbnail Preview
                  </p>
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-white/[0.1] bg-[#101016]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewThumbnailUrl}
                      alt="Course thumbnail preview"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingPlaylist || !parsedPlaylistId || !playlistTitle.trim()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#6366F1] px-4 py-2.5 text-xs font-semibold text-[#0a0a0c] shadow-[0_0_18px_rgba(0,229,255,0.2)] transition-opacity hover:opacity-90 disabled:opacity-45"
                >
                  {savingPlaylist ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Adding Playlist...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-3.5 w-3.5" />
                      <span>+ Add Playlist</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Existing Courses Grid */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">
                  {playlistScopeFilter === "global"
                    ? "Global Courses"
                    : "All Saved Playlists"}{" "}
                  ({filteredPlaylists.length})
                </h3>
                <span className="text-[11px] text-zinc-500">
                  Active global courses appear on every user&apos;s Home feed
                </span>
              </div>

              <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0e0e13] p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPlaylistScopeFilter("global")}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                    playlistScopeFilter === "global"
                      ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Global Only
                </button>
                <button
                  type="button"
                  onClick={() => setPlaylistScopeFilter("all")}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                    playlistScopeFilter === "all"
                      ? "bg-[#00E5FF]/15 text-[#00E5FF]"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  All (incl. User)
                </button>
              </div>
            </div>

            {filteredPlaylists.length === 0 ? (
              <div className="glass-panel rounded-2xl border border-white/[0.08] px-4 py-10 text-center text-xs text-zinc-500">
                {loadingData
                  ? "Loading playlists..."
                  : "No dynamic playlists added yet. Built-in default courses remain active on Home."}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredPlaylists.map((pl) => {
                  const isBusy = busyId === pl.id;
                  const isEditing = editingCourseId === pl.id;
                  const thumb = buildPlaylistThumbnailUrl(
                    pl.playlist_id,
                    pl.thumbnail_url,
                  );
                  return (
                    <article
                      key={pl.id}
                      className="glass-panel flex flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.08]"
                    >
                      <div>
                        <div className="relative aspect-video w-full overflow-hidden border-b border-white/[0.06] bg-[#08080b]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={thumb}
                            alt={pl.title}
                            className="h-full w-full object-cover"
                          />
                          <span
                            className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                              pl.is_global
                                ? "border-[#00E5FF]/40 bg-black/75 text-[#00E5FF]"
                                : "border-[#6366F1]/40 bg-black/75 text-[#c7d2fe]"
                            }`}
                          >
                            {pl.is_global
                              ? "🌐 Global (Visible to all users)"
                              : "👤 User Private"}
                          </span>
                          <span
                            className={`absolute right-2.5 top-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${
                              pl.is_active
                                ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-200"
                                : "border-zinc-500/40 bg-black/70 text-zinc-300"
                            }`}
                          >
                            {pl.is_active ? "Active" : "Hidden"}
                          </span>
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5 p-4">
                            <input
                              type="text"
                              value={editCourseTitle}
                              onChange={(e) => setEditCourseTitle(e.target.value)}
                              className="w-full rounded-lg border border-white/[0.14] bg-[#08080b] px-3 py-1.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                              placeholder="Course title"
                            />
                            <select
                              value={editCourseCategory}
                              onChange={(e) => setEditCourseCategory(e.target.value)}
                              className="w-full rounded-lg border border-white/[0.14] bg-[#08080b] px-3 py-1.5 text-xs text-white focus:border-[#00E5FF] focus:outline-none"
                            >
                              {COURSE_CATEGORY_OPTIONS.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={isBusy || !editCourseTitle.trim()}
                                onClick={() => void handleSavePlaylistEdit(pl.id)}
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#00E5FF]/20 px-3 py-1.5 text-[11px] font-semibold text-[#00E5FF] hover:bg-[#00E5FF]/30 disabled:opacity-50"
                              >
                                <Check className="h-3 w-3" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCourseId(null)}
                                className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-[11px] text-zinc-400 hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2 p-4">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md border border-[#00E5FF]/30 bg-[#00E5FF]/10 px-2 py-0.5 text-[10px] font-medium text-[#00E5FF]">
                                {pl.category}
                              </span>
                              <span className="truncate font-mono text-[10px] text-zinc-500">
                                {pl.playlist_id}
                              </span>
                            </div>
                            <h4 className="line-clamp-2 text-sm font-semibold text-white">
                              {pl.title}
                            </h4>
                            {pl.description && (
                              <p className="line-clamp-2 text-xs text-zinc-400">
                                {pl.description}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 border-t border-white/[0.06] bg-white/[0.02] p-3">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleTogglePlaylistVisibility(pl)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF] disabled:opacity-50"
                        >
                          {pl.is_active ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>Hide</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>Show</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStartEditPlaylist(pl)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-white/[0.1] bg-white/[0.04] px-2.5 py-2 text-[11px] font-medium text-zinc-200 transition-colors hover:border-[#00E5FF]/40 hover:text-[#00E5FF] disabled:opacity-50"
                          title="Edit title & category"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setDeleteCourseTarget(pl)}
                          className="inline-flex items-center justify-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] font-medium text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                          title="Delete playlist"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Playlist Confirmation Modal */}
      {deleteCourseTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm playlist deletion"
          onClick={() => setDeleteCourseTarget(null)}
        >
          <div
            className="glass-panel-strong w-full max-w-md rounded-2xl border border-white/[0.12] bg-[#0e0e13] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-500/35 bg-red-500/15 text-red-300">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Playlist?</h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Are you sure you want to permanently remove{" "}
                  <span className="font-semibold text-white">
                    {deleteCourseTarget.title}
                  </span>
                  ? This removes it from the Home course feed.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCourseTarget(null)}
                className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.08]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteCourseTarget.id}
                onClick={() => void handleConfirmDeletePlaylist()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-200 ring-1 ring-red-500/40 hover:bg-red-500/30 disabled:opacity-50"
              >
                {busyId === deleteCourseTarget.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Delete Playlist</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Screenshot Lightbox Modal */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Receipt preview"
          onClick={() => setLightboxUrl(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0e0e13] p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-4 px-1">
              <span className="text-xs font-semibold text-zinc-200">
                Payment Screenshot Preview
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.1]"
                >
                  <span>Open Original</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxUrl(null)}
                  aria-label="Close preview"
                  className="rounded-lg border border-white/[0.1] bg-white/[0.05] p-1 text-zinc-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxUrl}
              alt="Full resolution payment receipt"
              className="max-h-[78vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
