import { useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import type {
  ActivityCountsData,
  AnalyticsOverviewData,
  DailyStatsData,
  DownloadEventRecord,
} from '../lib/analytics';
import type { AppRelease } from '../data/releases';

interface AppAnalyticsCardProps {
  overview: AnalyticsOverviewData;
  dailyStats: DailyStatsData;
  activity: ActivityCountsData;
  releaseStatsMap: Record<string, number>;
  releases: AppRelease[];
  recentEvents: DownloadEventRecord[];
  isRefreshing: boolean;
  syncError?: string | null;
  onRefresh: () => void;
}

function formatRelativeTime(ms: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(ms));
}

export function AppAnalyticsCard({
  overview,
  dailyStats,
  activity,
  releaseStatsMap,
  releases,
  recentEvents,
  isRefreshing,
  syncError,
  onRefresh,
}: AppAnalyticsCardProps) {
  const [showDetails, setShowDetails] = useState(false);

  const metrics = [
    {
      label: 'Downloads',
      value: overview.totalDownloads,
      accentClass: 'border-t-2 border-t-[#22D3EE]',
      valueClass: 'text-[#22D3EE]',
      hint: 'Total tracked APK downloads',
    },
    {
      label: 'Active now',
      value: activity.activeNow,
      accentClass: 'border-t-2 border-t-[#34D399]',
      valueClass: 'text-[#34D399]',
      hint: 'Visitors active in last 5 min',
    },
    {
      label: 'Active 24h',
      value: activity.active24h,
      accentClass: 'border-t-2 border-t-zinc-100',
      valueClass: 'text-white',
      hint: 'Devices active in last 24 hours',
    },
    {
      label: 'Downloads today',
      value: dailyStats.downloads,
      accentClass: 'border-t-2 border-t-[#A3E635]',
      valueClass: 'text-[#A3E635]',
      hint: 'Downloads recorded today (UTC)',
    },
    {
      label: 'Devices',
      value: overview.uniqueDevices,
      accentClass: 'border-t-2 border-t-[#818CF8]',
      valueClass: 'text-[#818CF8]',
      hint: 'Unique devices tracked',
    },
  ];

  return (
    <section
      id="analytics"
      aria-label="Live App Analytics"
      className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#0D111A] p-6 sm:p-8 shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
    >
      {/* Header matching the App Analytics dashboard card */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-teal-400 to-blue-600 shadow-[0_8px_24px_rgba(34,211,238,0.22)]"
          >
            <TrendingUp className="h-6 w-6 text-[#06121C]" strokeWidth={2.4} />
          </div>

          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                App Analytics
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-400 max-w-xl leading-relaxed">
              Live analytics for the native MovieStreamBD app — downloads,
              activity, devices and release engagement.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh analytics counts"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-400/20"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Version Logs</span>
            {showDetails ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 5 Metric Tiles Grid */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
        {metrics.map((item) => (
          <div
            key={item.label}
            title={item.hint}
            className={`rounded-xl border border-white/10 bg-[#131824] px-4 py-5 text-center ${item.accentClass}`}
          >
            <div
              className={`font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums ${item.valueClass}`}
            >
              {item.value.toLocaleString()}
            </div>
            <div className="mt-1.5 text-xs sm:text-sm font-medium text-zinc-400">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {syncError ? (
        <p
          role="status"
          className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-xs text-amber-200"
        >
          {syncError}
        </p>
      ) : null}

      {/* Public Version Breakdown & Recent Download Feed */}
      {showDetails && (
        <div className="mt-6 border-t border-white/10 pt-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#111520] p-4">
            <h3 className="font-display text-sm font-bold text-white mb-3">
              Downloads by APK Version
            </h3>
            <div className="divide-y divide-white/10 text-xs">
              {releases.map((rel) => {
                const fbCount = releaseStatsMap[rel.tag] ?? 0;
                return (
                  <div
                    key={rel.tag}
                    className="flex items-center justify-between py-2.5"
                  >
                    <span className="font-mono font-semibold text-zinc-200">
                      {rel.tag}
                    </span>
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="text-cyan-300 font-semibold">
                        {fbCount.toLocaleString()} Firebase
                      </span>
                      <span className="text-zinc-500">
                        {rel.totalDownloads.toLocaleString()} GitHub
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111520] p-4">
            <h3 className="font-display text-sm font-bold text-white mb-3">
              Recent Download Activity
            </h3>
            {recentEvents.length === 0 ? (
              <p className="text-xs text-zinc-400 py-3">
                No download events recorded yet. Click any Download APK button
                to track live downloads.
              </p>
            ) : (
              <div className="divide-y divide-white/10 text-xs max-h-56 overflow-y-auto pr-1">
                {recentEvents.map((ev) => (
                  <div
                    key={ev.eventId}
                    className="flex items-center justify-between gap-2 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-semibold text-cyan-300">
                        {ev.releaseTag}
                      </span>
                      <span className="text-zinc-400">· {ev.platform}</span>
                      <span className="text-zinc-500 truncate">
                        ({ev.source})
                      </span>
                    </div>
                    <span className="shrink-0 text-zinc-400 tabular-nums">
                      {formatRelativeTime(ev.createdAtMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
