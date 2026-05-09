import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  CalendarDays,
  Clock3,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Ticket,
  TrendingUp,
  UserCheck,
  Users,
  X,
  ChevronRight,
  Trash2,
  Mail,
  Phone,
  Briefcase,
  User,
  Calendar,
  DollarSign,
} from 'lucide-react';
import {
  adminLogin,
  getAdminApplication,
  listAdminApplications,
  type AdminApplicationDetail,
  type AdminApplicationListItem,
  type AdminLoginResponse,
  type AdminUser,
} from './api';

const ADMIN_SESSION_KEY = 'undrground_admin_session';
const EVENT_CAPACITY = 22;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

type StoredAdminSession = {
  token: string;
  expiresAt: number;
  admin: AdminUser;
};

type DashboardSnapshot = {
  totalRegistered: number;
  totalAttended: number;
  totalMen: number;
  totalWomen: number;
  totalOtherGenders: number;
  totalPending: number;
  totalWaitlisted: number;
  totalRejected: number;
  recentRegistrations: number;
  latestRegistration: string | null;
  reviewRate: number;
  capacityRate: number;
  seasonLabel: string;
  lastUpdated: string;
  pendingApplicants: AdminApplicationDetail[];
  allApplicants: AdminApplicationDetail[];
  totalRevenue: number;
};

type Season = {
  id: string;
  name: string;
  number: string;
  maleCount: number;
  femaleCount: number;
  ticketPrice: number;
  isActive: boolean;
  createdAt: string;
};

type PendingApplicant = AdminApplicationDetail;

type Applicant = AdminApplicationDetail;

type PieSlice = {
  label: string;
  value: number;
  color: string;
  helper?: string;
};

function safeParseSession(): StoredAdminSession | null {
  if (typeof window === 'undefined') return null;

  const rawSession = window.localStorage.getItem(ADMIN_SESSION_KEY);
  if (!rawSession) return null;

  try {
    const parsed = JSON.parse(rawSession) as StoredAdminSession;
    if (!parsed.token || !parsed.admin || parsed.expiresAt <= Date.now()) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    window.localStorage.removeItem(ADMIN_SESSION_KEY);
    return null;
  }
}

function persistSession(payload: AdminLoginResponse) {
  if (typeof window === 'undefined') return;

  const session: StoredAdminSession = {
    token: payload.token,
    expiresAt: Date.now() + payload.expiresIn * 1000,
    admin: payload.admin,
  };

  window.localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
}

function clearSessionStorage() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ADMIN_SESSION_KEY);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US').format(value);
}

function formatDate(value: string | null) {
  if (!value) return 'No registrations yet';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}

function formatPercent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

const STATUS_META = {
  pending: {
    label: 'Pending review',
    badgeClass:
      'border-yellow-500/30 bg-yellow-500/15 text-yellow-300',
  },
  matched: {
    label: 'Matched',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
  },
  waitlisted: {
    label: 'Waitlisted',
    badgeClass: 'border-sky-500/30 bg-sky-500/15 text-sky-300',
  },
  rejected: {
    label: 'Rejected',
    badgeClass: 'border-red-500/30 bg-red-500/15 text-red-300',
  },
} as const;

function getSeasonLabel(now: Date) {
  return `${now.getFullYear()} Intake`;
}

function normalizeGender(gender: string | null | undefined) {
  return (gender || '').trim().toLowerCase();
}

async function fetchApplicationDetails(
  token: string,
  applications: AdminApplicationListItem[],
): Promise<AdminApplicationDetail[]> {
  const results: AdminApplicationDetail[] = [];

  for (let index = 0; index < applications.length; index += 12) {
    const batch = applications.slice(index, index + 12);
    const batchDetails = await Promise.all(
      batch.map((application) => getAdminApplication(token, application.id)),
    );
    results.push(...batchDetails);
  }

  return results;
}

async function buildDashboardSnapshot(token: string, seasons: Season[] = []): Promise<DashboardSnapshot> {
  const firstPage = await listAdminApplications(token, 1, 100);
  const remainingPages = Array.from(
    { length: Math.max(firstPage.pagination.totalPages - 1, 0) },
    (_, index) => listAdminApplications(token, index + 2, 100),
  );
  const extraPages = await Promise.all(remainingPages);
  const allApplications = [firstPage, ...extraPages].flatMap((page) => page.data);
  const details = await fetchApplicationDetails(token, allApplications);
  const now = new Date();
  const recentThreshold = now.getTime() - 7 * DAY_IN_MS;

  let totalMen = 0;
  let totalWomen = 0;
  let totalPending = 0;
  let totalWaitlisted = 0;
  let totalRejected = 0;
  let totalAttended = 0;
  let recentRegistrations = 0;
  let latestRegistrationTimestamp = 0;

  for (const applicant of details) {
    const gender = normalizeGender(applicant.gender);
    const createdAt = new Date(applicant.created_at).getTime();

    if (gender === 'male' || gender === 'man') totalMen += 1;
    if (gender === 'female' || gender === 'woman') totalWomen += 1;

    if (applicant.status === 'pending') totalPending += 1;
    if (applicant.status === 'waitlisted') totalWaitlisted += 1;
    if (applicant.status === 'rejected') totalRejected += 1;
    if (applicant.status === 'matched') totalAttended += 1;

    if (createdAt >= recentThreshold) recentRegistrations += 1;
    if (createdAt > latestRegistrationTimestamp) latestRegistrationTimestamp = createdAt;
  }

  const totalRegistered = details.length;
  const totalOtherGenders = Math.max(totalRegistered - totalMen - totalWomen, 0);
  const reviewedCount = Math.max(totalRegistered - totalPending, 0);
  const pendingApplicants = details.filter((app) => app.status === 'pending');

  const activeSeason = seasons.find((s) => s.isActive) || seasons[0];
  const ticketPrice = activeSeason?.ticketPrice || 0;
  const totalRevenue = totalAttended * ticketPrice;

  return {
    totalRegistered,
    totalAttended,
    totalMen,
    totalWomen,
    totalOtherGenders,
    totalPending,
    totalWaitlisted,
    totalRejected,
    recentRegistrations,
    latestRegistration: latestRegistrationTimestamp
      ? new Date(latestRegistrationTimestamp).toISOString()
      : null,
    reviewRate: totalRegistered ? reviewedCount / totalRegistered : 0,
    capacityRate: EVENT_CAPACITY ? Math.min(totalAttended / EVENT_CAPACITY, 1) : 0,
    seasonLabel: getSeasonLabel(now),
    lastUpdated: now.toISOString(),
    pendingApplicants,
    allApplicants: details,
    totalRevenue,
  };
}

function MetricCard({
  label,
  value,
  helper,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string;
  helper: string;
  icon: typeof Users;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`dashboard-card ${onClick ? 'cursor-pointer transition hover:border-accent hover:border-opacity-50' : ''}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="label-sm text-secondary">{label}</p>
          <p className="mt-4 text-4xl font-semibold tracking-tight text-primary">{value}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-accent">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-6 text-sm text-secondary">{helper}</p>
    </div>
  );
}

function ApplicantDetailModal({
  isOpen,
  onClose,
  applicant,
}: {
  isOpen: boolean;
  onClose: () => void;
  applicant: Applicant | null;
}) {
  if (!isOpen || !applicant) return null;

  const statusKey = applicant.status as keyof typeof STATUS_META;
  const statusMeta = STATUS_META[statusKey] || STATUS_META.pending;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="dashboard-card max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold text-primary">{applicant.full_name}</h2>
            <p className="mt-2 text-sm text-secondary">
              Applied {formatDate(applicant.created_at)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-secondary transition hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6">
          {/* Basic Information */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="mb-4 text-lg font-semibold text-primary">Basic Information</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-start gap-3">
                <User className="mt-1 h-5 w-5 text-accent shrink-0" />
                <div>
                  <p className="label-sm text-secondary">Full Name</p>
                  <p className="mt-2 text-primary">{applicant.full_name}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Calendar className="mt-1 h-5 w-5 text-accent shrink-0" />
                <div>
                  <p className="label-sm text-secondary">Age</p>
                  <p className="mt-2 text-primary">
                    {applicant.age ? String(applicant.age) : 'Not provided'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="mt-1 h-5 w-5 text-accent shrink-0" />
                <div>
                  <p className="label-sm text-secondary">Email</p>
                  <p className="mt-2 text-primary break-all">{applicant.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-1 h-5 w-5 text-accent shrink-0" />
                <div>
                  <p className="label-sm text-secondary">Phone</p>
                  <p className="mt-2 text-primary">{applicant.phone || 'Not provided'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 md:col-span-2">
                <Briefcase className="mt-1 h-5 w-5 text-accent shrink-0" />
                <div className="flex-1">
                  <p className="label-sm text-secondary">Profession</p>
                  <p className="mt-2 text-primary">{applicant.profession || 'Not provided'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Additional Information */}
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="mb-4 text-lg font-semibold text-primary">Additional Information</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="label-sm text-secondary">Gender</p>
                <p className="mt-2 capitalize text-primary">{applicant.gender || 'Not provided'}</p>
              </div>
              <div>
                <p className="label-sm text-secondary">Status</p>
                <div
                  className={`mt-2 inline-flex rounded-full border px-3 py-1 text-sm font-medium ${statusMeta.badgeClass}`}
                >
                  {statusMeta.label}
                </div>
              </div>
              {applicant.social_profile && (
                <div className="md:col-span-2">
                  <p className="label-sm text-secondary">Social Profile</p>
                  <a
                    href={applicant.social_profile}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 break-all text-accent hover:text-accent/80 transition"
                  >
                    {applicant.social_profile}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Quiz Responses (if available) */}
          {applicant.quiz && Object.keys(applicant.quiz).length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <h3 className="mb-4 text-lg font-semibold text-primary">Quiz Responses</h3>
              <div className="space-y-4">
                {Object.entries(applicant.quiz).map(([key, value]) => (
                  <div
                    key={key}
                    className="rounded-lg border border-white/8 bg-black/25 p-4"
                  >
                    <p className="label-sm text-secondary">{key}</p>
                    <p className="mt-2 text-primary">
                      {typeof value === 'string' || typeof value === 'number'
                        ? String(value)
                        : JSON.stringify(value)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
            <div className="grid gap-2 text-xs text-secondary">
              <div className="flex justify-between">
                <span>Applied</span>
                <span>{formatDateTime(applicant.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span>Last Updated</span>
                <span>{formatDateTime(applicant.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GenderBreakdownModal({
  isOpen,
  onClose,
  label,
  applicants,
  totalApplicants,
  onSelectApplicant,
}: {
  isOpen: boolean;
  onClose: () => void;
  label: string;
  applicants: Applicant[];
  totalApplicants: number;
  onSelectApplicant: (applicant: Applicant) => void;
}) {
  if (!isOpen) return null;

  const total = applicants.length;
  const matched = applicants.filter((app) => app.status === 'matched').length;
  const pending = applicants.filter((app) => app.status === 'pending').length;
  const waitlisted = applicants.filter((app) => app.status === 'waitlisted').length;
  const rejected = applicants.filter((app) => app.status === 'rejected').length;
  const share = totalApplicants ? Math.round((total / totalApplicants) * 100) : 0;

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="dashboard-card max-h-[90vh] w-full max-w-3xl overflow-y-auto">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="label-sm text-secondary">Gender Focus</p>
            <h2 className="mt-2 text-3xl font-semibold text-primary">{label} applicants</h2>
            <p className="mt-2 text-sm text-secondary">
              {total} applicant{total !== 1 ? 's' : ''} • {share}% of total
            </p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-secondary transition hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
            <p className="label-sm text-secondary">Matched</p>
            <p className="mt-3 text-2xl font-semibold text-primary">{formatNumber(matched)}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
            <p className="label-sm text-secondary">Pending</p>
            <p className="mt-3 text-2xl font-semibold text-primary">{formatNumber(pending)}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
            <p className="label-sm text-secondary">Waitlisted</p>
            <p className="mt-3 text-2xl font-semibold text-primary">{formatNumber(waitlisted)}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-black/25 p-4">
            <p className="label-sm text-secondary">Rejected</p>
            <p className="mt-3 text-2xl font-semibold text-primary">{formatNumber(rejected)}</p>
          </div>
        </div>

        <div className="space-y-3">
          {applicants.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
              <Users className="mx-auto h-10 w-10 text-secondary/50" />
              <p className="mt-4 text-sm text-secondary">No applicants found for this group.</p>
            </div>
          ) : (
            applicants.map((applicant) => {
              const statusKey = applicant.status as keyof typeof STATUS_META;
              const statusMeta = STATUS_META[statusKey] || STATUS_META.pending;
              return (
                <button
                  key={applicant.id}
                  onClick={() => onSelectApplicant(applicant)}
                  className="w-full text-left rounded-2xl border border-white/8 bg-black/25 p-4 transition hover:border-accent/50 hover:bg-black/35"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-primary truncate">
                        {applicant.full_name}
                      </h3>
                      <p className="mt-1 text-sm text-secondary truncate">{applicant.email}</p>
                      <p className="mt-1 text-xs text-secondary">
                        {applicant.profession || 'Profession not provided'} • Applied{' '}
                        {formatDate(applicant.created_at)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function PendingReviewModal({
  isOpen,
  onClose,
  pendingApplicants,
  isLoading,
  onSelectApplicant,
}: {
  isOpen: boolean;
  onClose: () => void;
  pendingApplicants: PendingApplicant[];
  isLoading: boolean;
  onSelectApplicant: (applicant: PendingApplicant) => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="dashboard-card max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold text-primary">Pending Review</h2>
            <p className="mt-2 text-sm text-secondary">
              {pendingApplicants.length} applicant{pendingApplicants.length !== 1 ? 's' : ''} waiting
            </p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-secondary transition hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl border border-white/8 bg-white/[0.03]"
              />
            ))}
          </div>
        ) : pendingApplicants.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
            <UserCheck className="mx-auto h-12 w-12 text-secondary/50" />
            <p className="mt-4 text-sm text-secondary">No applicants pending review</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingApplicants.map((applicant) => (
              <button
                key={applicant.id}
                onClick={() => onSelectApplicant(applicant)}
                className="w-full text-left rounded-2xl border border-white/8 bg-black/25 p-4 transition hover:border-accent/50 hover:bg-black/35"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-primary truncate">{applicant.full_name}</h3>
                    <p className="mt-1 text-sm text-secondary truncate">{applicant.email}</p>
                    <p className="mt-1 text-xs text-secondary">
                      {applicant.profession || 'Profession not provided'} • Applied{' '}
                      {formatDate(applicant.created_at)}
                    </p>
                  </div>
                  <ChevronRight className="mt-1 h-5 w-5 text-secondary shrink-0" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SeasonCard({
  season,
  onClick,
}: {
  season: Season;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="dashboard-card cursor-pointer transition hover:border-accent hover:border-opacity-50"
    >
      <div className="space-y-4">
        <p className="label-sm text-secondary">Season</p>
        <h3 className="text-2xl font-semibold text-primary">{season.name}</h3>
        <p className="text-sm text-secondary">{season.number}</p>
        <div className="pt-2 flex items-center text-accent text-sm font-medium gap-1">
          Manage <ChevronRight className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}

function SeasonModal({
  isOpen,
  onClose,
  seasons,
  onNewSeason,
  onEndSeason,
  onVisitSeason,
}: {
  isOpen: boolean;
  onClose: () => void;
  seasons: Season[];
  onNewSeason: (season: Omit<Season, 'id' | 'createdAt'>) => void;
  onEndSeason: (seasonId: string) => void;
  onVisitSeason: (seasonId: string) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    number: '',
    maleCount: '',
    femaleCount: '',
    ticketPrice: '',
  });

  const currentSeason = seasons.find((s) => s.isActive) || seasons[0];

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      formData.name &&
      formData.number &&
      formData.maleCount &&
      formData.femaleCount &&
      formData.ticketPrice
    ) {
      onNewSeason({
        name: formData.name,
        number: formData.number,
        maleCount: parseInt(formData.maleCount, 10),
        femaleCount: parseInt(formData.femaleCount, 10),
        ticketPrice: parseFloat(formData.ticketPrice),
        isActive: true,
      });
      setFormData({
        name: '',
        number: '',
        maleCount: '',
        femaleCount: '',
        ticketPrice: '',
      });
      setShowForm(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="dashboard-card max-h-[90vh] w-full max-w-2xl overflow-y-auto">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-3xl font-semibold text-primary">
              {currentSeason?.name} <span className="text-secondary">(Current Season)</span>
            </h2>
            <p className="mt-2 text-sm text-secondary">{currentSeason?.number}</p>
          </div>
          <button
            onClick={onClose}
            className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-2 text-secondary transition hover:text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Action Buttons */}
        <div className="mb-8 flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            New Season
          </button>
          {currentSeason && (
            <button
              onClick={() => onEndSeason(currentSeason.id)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300 transition hover:border-red-500/50 hover:bg-red-500/15"
            >
              <Trash2 className="h-4 w-4" />
              End Season
            </button>
          )}
        </div>

        {/* New Season Form */}
        {showForm && (
          <div className="mb-8 rounded-2xl border border-white/10 bg-white/5 p-6">
            <h3 className="mb-4 text-lg font-semibold text-primary">Create New Season</h3>
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="label-sm text-secondary">Season Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="form-input-editorial mt-2"
                  placeholder="e.g., Season Alpha"
                />
              </div>
              <div>
                <label className="label-sm text-secondary">Season Number</label>
                <input
                  type="text"
                  value={formData.number}
                  onChange={(e) => setFormData({ ...formData, number: e.target.value })}
                  className="form-input-editorial mt-2"
                  placeholder="e.g., S1"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-sm text-secondary">Number of Males</label>
                  <input
                    type="number"
                    value={formData.maleCount}
                    onChange={(e) => setFormData({ ...formData, maleCount: e.target.value })}
                    className="form-input-editorial mt-2"
                    placeholder="0"
                    min="0"
                  />
                </div>
                <div>
                  <label className="label-sm text-secondary">Number of Females</label>
                  <input
                    type="number"
                    value={formData.femaleCount}
                    onChange={(e) => setFormData({ ...formData, femaleCount: e.target.value })}
                    className="form-input-editorial mt-2"
                    placeholder="0"
                    min="0"
                  />
                </div>
              </div>
              <div>
                <label className="label-sm text-secondary">Entry Ticket Price</label>
                <input
                  type="number"
                  value={formData.ticketPrice}
                  onChange={(e) => setFormData({ ...formData, ticketPrice: e.target.value })}
                  className="form-input-editorial mt-2"
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="flex-1 rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  Submit
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-secondary transition hover:text-primary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Season List */}
        <div>
          <h3 className="mb-4 text-lg font-semibold text-primary">All Seasons</h3>
          <div className="space-y-3">
            {seasons.length === 0 ? (
              <p className="text-sm text-secondary">No seasons yet. Create one to get started.</p>
            ) : (
              seasons.map((season) => (
                <div
                  key={season.id}
                  className="flex items-start justify-between gap-4 rounded-2xl border border-white/8 bg-black/25 p-4"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-primary">{season.name}</h4>
                      {season.isActive && (
                        <span className="rounded-full bg-green-500/20 px-2 py-1 text-xs font-medium text-green-300">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-secondary">{season.number}</p>
                    <div className="mt-2 grid gap-2 text-xs text-secondary sm:grid-cols-3">
                      <p>Males: {season.maleCount}</p>
                      <p>Females: {season.femaleCount}</p>
                      <p>Ticket: ${season.ticketPrice.toFixed(2)}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => onVisitSeason(season.id)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-accent transition hover:border-accent/50 hover:bg-white/8"
                  >
                    Visit <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PieChart({
  slices,
  title,
  subtitle,
  centerLabel,
}: {
  slices: PieSlice[];
  title: string;
  subtitle: string;
  centerLabel: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <div className="dashboard-card">
      <div className="flex items-start justify-between gap-6">
        <div>
          <h3 className="text-xl font-semibold tracking-tight text-primary">{title}</h3>
          <p className="mt-2 text-sm text-secondary">{subtitle}</p>
        </div>
        <div className="shrink-0 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-secondary">
          Live
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[220px_1fr] lg:items-center">
        <div className="relative mx-auto h-[220px] w-[220px]">
          <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="14"
            />
            {total > 0 ? (
              slices.map((slice) => {
                const dashLength = (slice.value / total) * circumference;
                const segment = (
                  <circle
                    key={slice.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="14"
                    strokeLinecap="butt"
                    strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                    strokeDashoffset={-accumulated}
                  />
                );
                accumulated += dashLength;
                return segment;
              })
            ) : (
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="14"
              />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-4xl font-semibold tracking-tight text-primary">
              {formatNumber(total)}
            </span>
            <span className="mt-2 text-[11px] uppercase tracking-[0.18em] text-secondary">
              {centerLabel}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {slices.map((slice) => {
            const percentage = total ? Math.round((slice.value / total) * 100) : 0;
            return (
              <div
                key={slice.label}
                className="rounded-2xl border border-white/8 bg-black/25 px-4 py-4"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    <div>
                      <p className="text-sm font-medium text-primary">{slice.label}</p>
                      {slice.helper ? (
                        <p className="mt-1 text-xs text-secondary">{slice.helper}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-base font-semibold text-primary">{formatNumber(slice.value)}</p>
                    <p className="text-xs text-secondary">{percentage}%</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const [session, setSession] = useState<StoredAdminSession | null>(() => safeParseSession());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [snapshot, setSnapshot] = useState<DashboardSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [seasons, setSeasons] = useState<Season[]>([
    {
      id: '1',
      name: 'Season Alpha',
      number: 'S1',
      maleCount: 11,
      femaleCount: 11,
      ticketPrice: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState(false);
  const [isPendingReviewModalOpen, setIsPendingReviewModalOpen] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant | null>(null);
  const [isApplicantDetailOpen, setIsApplicantDetailOpen] = useState(false);
  const [isGenderModalOpen, setIsGenderModalOpen] = useState(false);
  const [genderModalLabel, setGenderModalLabel] = useState<'Men' | 'Women'>('Men');

  useEffect(() => {
    if (!session) {
      setSnapshot(null);
      return;
    }

    let isCancelled = false;

    async function loadDashboard() {
      setIsLoading(true);
      setDashboardError('');

      try {
        const nextSnapshot = await buildDashboardSnapshot(session.token, seasons);
        if (!isCancelled) {
          setSnapshot(nextSnapshot);
        }
      } catch (error) {
        if (isCancelled) return;

        const err = error as Error & { status?: number };
        if (err.status === 401) {
          clearSessionStorage();
          setSession(null);
          setLoginError('Your admin session expired. Please sign in again.');
        } else {
          setDashboardError(err.message || 'Unable to load dashboard data.');
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      isCancelled = true;
    };
  }, [session, refreshCount, seasons]);

  const genderSlices = useMemo<PieSlice[]>(() => {
    if (!snapshot) return [];

    const slices: PieSlice[] = [
      { label: 'Men', value: snapshot.totalMen, color: '#7b2cbf' },
      { label: 'Women', value: snapshot.totalWomen, color: '#f97316' },
    ];

    if (snapshot.totalOtherGenders > 0) {
      slices.push({
        label: 'Other / undisclosed',
        value: snapshot.totalOtherGenders,
        color: '#14b8a6',
      });
    }

    return slices;
  }, [snapshot]);

  const attendanceSlices = useMemo<PieSlice[]>(() => {
    if (!snapshot) return [];

    return [
      {
        label: 'Attended',
        value: snapshot.totalAttended,
        color: '#22c55e',
        helper: 'Currently based on matched status in the admin pipeline.',
      },
      {
        label: 'Registered only',
        value: Math.max(snapshot.totalRegistered - snapshot.totalAttended, 0),
        color: '#52525b',
        helper: 'Applicants still pending, waitlisted, or not yet matched.',
      },
    ];
  }, [snapshot]);

  const pendingApplicants = useMemo<PendingApplicant[]>(() => {
    if (!snapshot || !snapshot.pendingApplicants) return [];
    return snapshot.pendingApplicants;
  }, [snapshot]);

  const maleApplicants = useMemo<Applicant[]>(() => {
    if (!snapshot) return [];
    return snapshot.allApplicants.filter((app) => {
      const gender = normalizeGender(app.gender);
      return gender === 'male' || gender === 'man';
    });
  }, [snapshot]);

  const femaleApplicants = useMemo<Applicant[]>(() => {
    if (!snapshot) return [];
    return snapshot.allApplicants.filter((app) => {
      const gender = normalizeGender(app.gender);
      return gender === 'female' || gender === 'woman';
    });
  }, [snapshot]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');

    try {
      const response = await adminLogin(email.trim(), password);
      persistSession(response);
      setSession({
        token: response.token,
        expiresAt: Date.now() + response.expiresIn * 1000,
        admin: response.admin,
      });
      setPassword('');
    } catch (error) {
      const err = error as Error;
      setLoginError(err.message || 'Unable to sign in.');
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleLogout() {
    clearSessionStorage();
    setSession(null);
    setSnapshot(null);
    setPassword('');
  }

  function handleNewSeason(newSeason: Omit<Season, 'id' | 'createdAt'>) {
    const season: Season = {
      ...newSeason,
      id: Date.now().toString(),
      createdAt: new Date().toISOString(),
    };
    setSeasons((prev) => [season, ...prev.map((s) => ({ ...s, isActive: false }))]);
  }

  function handleEndSeason(seasonId: string) {
    setSeasons((prev) =>
      prev.map((s) => (s.id === seasonId ? { ...s, isActive: false } : s))
    );
  }

  function handleVisitSeason(seasonId: string) {
    const season = seasons.find((s) => s.id === seasonId);
    if (season) {
      console.log('Visiting season:', season);
    }
  }

  function handleSelectApplicant(applicant: Applicant) {
    setSelectedApplicant(applicant);
    setIsPendingReviewModalOpen(false);
    setIsGenderModalOpen(false);
    setIsApplicantDetailOpen(true);
  }

  function openGenderModal(label: 'Men' | 'Women') {
    setGenderModalLabel(label);
    setIsGenderModalOpen(true);
  }

  if (!session) {
    return (
      <div className="dashboard-shell min-h-screen px-6 py-10 text-primary md:px-10">
        <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl items-center">
          <div className="grid w-full gap-10 lg:grid-cols-[1.2fr_420px]">
            <section className="space-y-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-secondary">
                <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                Admin Access Only
              </div>
              <div className="space-y-4">
                <h1 className="max-w-2xl text-5xl font-semibold tracking-tight text-primary md:text-6xl">
                  UNDRGROUND dashboard for live admin oversight.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-secondary">
                  Review registration volume, cohort status, gender mix, and high-level event
                  readiness from one clean frontend view.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="dashboard-card">
                  <p className="label-sm text-secondary">Monitoring Session</p>
                  <p className="mt-4 text-2xl font-semibold text-primary">Live snapshot</p>
                  <p className="mt-3 text-sm text-secondary">Updates on demand after sign-in.</p>
                </div>
                <div className="dashboard-card">
                  <p className="label-sm text-secondary">Season</p>
                  <p className="mt-4 text-2xl font-semibold text-primary">{getSeasonLabel(new Date())}</p>
                  <p className="mt-3 text-sm text-secondary">Focused on the current intake cycle.</p>
                </div>
                <div className="dashboard-card">
                  <p className="label-sm text-secondary">Event Target</p>
                  <p className="mt-4 text-2xl font-semibold text-primary">{EVENT_CAPACITY} people</p>
                  <p className="mt-3 text-sm text-secondary">Matches the current curated cohort size.</p>
                </div>
              </div>
            </section>

            <section className="dashboard-card self-center">
              <h2 className="text-2xl font-semibold tracking-tight text-primary">Admin sign in</h2>
              <p className="mt-3 text-sm leading-6 text-secondary">
                Use your existing admin credentials to open the dashboard at
                <span className="ml-1 text-primary">/admin/dashboard</span>.
              </p>

              <form className="mt-8 space-y-5" onSubmit={handleLogin}>
                <div className="space-y-2">
                  <label className="label-sm text-secondary">Email</label>
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="form-input-editorial"
                    placeholder="admin@undrground.in"
                  />
                </div>
                <div className="space-y-2">
                  <label className="label-sm text-secondary">Password</label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="form-input-editorial"
                    placeholder="Enter password"
                  />
                </div>

                {loginError ? (
                  <div className="rounded-2xl border border-red-500/25 bg-red-500/8 px-4 py-3 text-sm text-red-300">
                    {loginError}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full rounded-2xl bg-[var(--color-accent)] px-5 py-4 text-sm font-semibold uppercase tracking-[0.18em] text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoggingIn ? 'Signing in...' : 'Open dashboard'}
                </button>
              </form>
            </section>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-shell min-h-screen px-6 py-8 text-primary md:px-10">
      <div className="mx-auto max-w-7xl">
        <header className="dashboard-card mb-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-secondary">
                <ShieldCheck className="h-4 w-4 text-[var(--color-accent)]" />
                Admin Dashboard
              </div>
              <div>
                <h1 className="text-4xl font-semibold tracking-tight text-primary md:text-5xl">
                  Platform activity overview
                </h1>
                <p className="mt-3 max-w-3xl text-base leading-7 text-secondary">
                  Quick visibility into registrations, attendance progress, gender split, and
                  event-readiness signals for the current UNDRGROUND intake.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <p className="text-sm font-medium text-primary">{session.admin.name}</p>
                <p className="mt-1 text-xs uppercase tracking-[0.18em] text-secondary">
                  {session.admin.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefreshCount((value) => value + 1)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-primary transition hover:border-[var(--color-accent)] hover:text-white"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-transparent px-4 py-3 text-sm font-medium text-secondary transition hover:border-red-500/40 hover:text-red-300"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </div>
        </header>

        {dashboardError ? (
          <div className="dashboard-card mb-8 border-red-500/20">
            <h2 className="text-xl font-semibold text-primary">Dashboard unavailable</h2>
            <p className="mt-3 text-sm text-secondary">{dashboardError}</p>
          </div>
        ) : null}

        {isLoading && !snapshot ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="dashboard-card h-[182px] animate-pulse bg-white/[0.03]"
              />
            ))}
          </div>
        ) : null}

        {snapshot ? (
          <div className="space-y-8">
            <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
              <SeasonCard
                season={seasons[0]}
                onClick={() => setIsSeasonModalOpen(true)}
              />
              <MetricCard
                label="Registered"
                value={formatNumber(snapshot.totalRegistered)}
                helper="Total applications received across the current intake."
                icon={Users}
              />
              <MetricCard
                label="Total Revenue"
                value={formatCurrency(snapshot.totalRevenue)}
                helper="Revenue generated from attended applicants based on season ticket price."
                icon={DollarSign}
              />
              <MetricCard
                label="Men"
                value={formatNumber(snapshot.totalMen)}
                helper="Applicants who identified as male or man."
                icon={Activity}
                onClick={() => openGenderModal('Men')}
              />
            </section>

            <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Women"
                value={formatNumber(snapshot.totalWomen)}
                helper="Applicants who identified as female or woman."
                icon={TrendingUp}
                onClick={() => openGenderModal('Women')}
              />
              <MetricCard
                label="Pending Review"
                value={formatNumber(snapshot.totalPending)}
                helper="Applications still awaiting an admin status decision."
                icon={Clock3}
                onClick={() => setIsPendingReviewModalOpen(true)}
              />
              <MetricCard
                label="Waitlisted"
                value={formatNumber(snapshot.totalWaitlisted)}
                helper="Applicants parked for a future cohort or fallback slot."
                icon={Ticket}
              />
              <MetricCard
                label="Last 7 Days"
                value={formatNumber(snapshot.recentRegistrations)}
                helper="New registrations captured during the trailing week."
                icon={CalendarDays}
              />
            </section>

            <section className="grid gap-6 xl:grid-cols-2">
              <PieChart
                title="Gender distribution"
                subtitle="A quick read on the applicant mix for the current intake."
                centerLabel="Applicants"
                slices={genderSlices}
              />
              <PieChart
                title="Attendance vs registration"
                subtitle="Attended is currently estimated from matched applicants in admin status data."
                centerLabel="People"
                slices={attendanceSlices}
              />
            </section>

            <section className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
              <div className="dashboard-card">
                <h2 className="text-2xl font-semibold tracking-tight text-primary">
                  Monitoring context
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-secondary">
                  These high-level markers give admins fast context around the current monitoring
                  session, intake season, and event readiness without leaving the dashboard.
                </p>

                <div className="mt-8 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <p className="label-sm text-secondary">Session</p>
                    <p className="mt-3 text-2xl font-semibold text-primary">Live snapshot</p>
                    <p className="mt-2 text-sm text-secondary">
                      Refreshed {formatDateTime(snapshot.lastUpdated)}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <p className="label-sm text-secondary">Season</p>
                    <p className="mt-3 text-2xl font-semibold text-primary">{snapshot.seasonLabel}</p>
                    <p className="mt-2 text-sm text-secondary">Current application intake window.</p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <p className="label-sm text-secondary">Event Target</p>
                    <p className="mt-3 text-2xl font-semibold text-primary">{EVENT_CAPACITY} seats</p>
                    <p className="mt-2 text-sm text-secondary">
                      {formatPercent(snapshot.capacityRate)} of target currently filled by matched
                      applicants.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <p className="label-sm text-secondary">Latest Registration</p>
                    <p className="mt-3 text-2xl font-semibold text-primary">
                      {formatDate(snapshot.latestRegistration)}
                    </p>
                    <p className="mt-2 text-sm text-secondary">
                      Most recent applicant activity visible to admins.
                    </p>
                  </div>
                </div>
              </div>

              <div className="dashboard-card">
                <h2 className="text-2xl font-semibold tracking-tight text-primary">Status pulse</h2>
                <p className="mt-3 text-sm leading-6 text-secondary">
                  A compact summary of the admin pipeline so you can see what needs attention next.
                </p>

                <div className="mt-8 space-y-4">
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-primary">Matched / attended</span>
                      <span className="text-lg font-semibold text-primary">
                        {formatNumber(snapshot.totalAttended)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-primary">Pending review</span>
                      <span className="text-lg font-semibold text-primary">
                        {formatNumber(snapshot.totalPending)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-primary">Waitlisted</span>
                      <span className="text-lg font-semibold text-primary">
                        {formatNumber(snapshot.totalWaitlisted)}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/8 bg-black/25 p-5">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-medium text-primary">Rejected</span>
                      <span className="text-lg font-semibold text-primary">
                        {formatNumber(snapshot.totalRejected)}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-8 text-xs leading-6 text-secondary">
                  Attendance is currently represented using the existing
                  <span className="mx-1 text-primary">matched</span>
                  admin status because the backend does not yet expose a separate attendance field.
                </p>
              </div>
            </section>
          </div>
        ) : null}

        <SeasonModal
          isOpen={isSeasonModalOpen}
          onClose={() => setIsSeasonModalOpen(false)}
          seasons={seasons}
          onNewSeason={handleNewSeason}
          onEndSeason={handleEndSeason}
          onVisitSeason={handleVisitSeason}
        />

        <PendingReviewModal
          isOpen={isPendingReviewModalOpen}
          onClose={() => setIsPendingReviewModalOpen(false)}
          pendingApplicants={pendingApplicants}
          isLoading={isLoading}
          onSelectApplicant={handleSelectApplicant}
        />

        <ApplicantDetailModal
          isOpen={isApplicantDetailOpen}
          onClose={() => setIsApplicantDetailOpen(false)}
          applicant={selectedApplicant}
        />

        <GenderBreakdownModal
          isOpen={isGenderModalOpen}
          onClose={() => setIsGenderModalOpen(false)}
          label={genderModalLabel}
          applicants={genderModalLabel === 'Men' ? maleApplicants : femaleApplicants}
          totalApplicants={snapshot?.totalRegistered || 0}
          onSelectApplicant={handleSelectApplicant}
        />
      </div>
    </div>
  );
}

export default AdminDashboard;
