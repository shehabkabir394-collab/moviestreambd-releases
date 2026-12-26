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
import { getTvTrackTag, type AppRelease } from '../data/releases';

interface AppAnalyticsCardProps {
  overview: AnalyticsOverviewData;
  dailyStats: DailyStatsData;
  activity: ActivityCountsData;
  releaseStatsMap: Record<string, number>;
  mobileReleases: AppRelease[];
  tvReleases: AppRelease[];
  recentEvents: DownloadEventRecord[];
  isRefreshing: boolean;
  syncError?: string | null;
  onRefresh: () => void;
  onToggleDetails?: (open: boolean) => void;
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
  mobileReleases,
  tvReleases,
  recentEvents,
  isRefreshing,
  syncError,
  onRefresh,
  onToggleDetails,
}: AppAnalyticsCardProps) {
  const [showDetails, setShowDetails] = useState(false);

  const metrics = [
    {
      label: 'Total Downloads',
      value: overview.totalDownloads,
      valueClass: 'text-[#22D3EE]',
      hint: 'Total tracked APK downloads',
    },
    {
      label: 'Active Now',
      value: activity.activeNow,
      valueClass: 'text-[#34D399]',
      hint: 'Visitors active in last 5 min',
    },
    {
      label: 'Active 24h',
      value: activity.active24h,
      valueClass: 'text-white',
      hint: 'Devices active in last 24 hours',
    },
    {
      label: 'Downloads Today',
      value: dailyStats.downloads,
      valueClass: 'text-[#A3E635]',
      hint: 'Downloads recorded today (UTC)',
    },
    {
      label: 'Unique Devices',
      value: overview.uniqueDevices,
      valueClass: 'text-[#818CF8]',
      hint: 'Unique devices tracked',
    },
  ];

  return (
    <section
      id="analytics"
      aria-label="Live App Analytics"
      className="scroll-mt-20 rounded-2xl border border-white/10 bg-[#121216] overflow-hidden"
    >
      {/* 5-Column Live Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
        {metrics.map((item) => (
          <div
            key={item.label}
            title={item.hint}
            className="px-4 py-5 text-center"
          >
            <div
              className={`font-display text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums ${item.valueClass}`}
            >
              {item.value.toLocaleString()}
            </div>
            <div className="mt-1 text-xs font-medium tracking-wide text-zinc-400">
              {item.label}
            </div>
          </div>
        ))}
      </div>

      {/* Compact Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0D0E13] px-5 py-3">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <TrendingUp className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
          <span className="font-medium text-zinc-200">App Analytics</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>Live Phone &amp; Android TV stats</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh analytics counts"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !showDetails;
              setShowDetails(next);
              onToggleDetails?.(next);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-400/20 whitespace-nowrap shrink-0"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Version Logs</span>
            {showDetails ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {syncError ? (
        <p
          role="status"
          className="border-t border-amber-400/20 bg-amber-400/10 px-5 py-2.5 text-xs text-amber-200"
        >
          {syncError}
        </p>
      ) : null}

      {/* Separate Phone & TV Version Breakdown + Recent Download Feed */}
      {showDetails && (
        <div className="border-t border-white/10 bg-[#0B0C10] p-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#111520] p-4 space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold text-white mb-2">
                Phone App Versions
              </h3>
              <div className="divide-y divide-white/10 text-xs">
                {mobileReleases.map((rel) => {
                  const fbCount = releaseStatsMap[rel.tag] ?? 0;
                  return (
                    <div
                      key={`phone-${rel.tag}`}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="font-mono font-semibold text-zinc-200">
                        {rel.tag}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-cyan-300 font-semibold">
                          {fbCount.toLocaleString()} Portal
                        </span>
                        <span className="text-zinc-500">
                          {rel.totalDownloads.toLocaleString()} Releases
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/10 pt-3">
              <h3 className="font-display text-sm font-bold text-white mb-2">
                Android TV App Versions
              </h3>
              <div className="divide-y divide-white/10 text-xs">
                {tvReleases.map((rel) => {
                  const tvCount = releaseStatsMap[getTvTrackTag(rel.tag)] ?? 0;
                  return (
                    <div
                      key={`tv-${rel.tag}`}
                      className="flex items-center justify-between py-2"
                    >
                      <span className="font-mono font-semibold text-zinc-200">
                        {rel.tag}
                      </span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-rose-300 font-semibold">
                          {tvCount.toLocaleString()} Portal
                        </span>
                        {rel.hasDedicatedTvApk ? (
                          <span className="text-zinc-500">
                            {rel.totalDownloads.toLocaleString()} Releases
                          </span>
                        ) : (
                          <span className="text-zinc-500">Sideload</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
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
              <div className="divide-y divide-white/10 text-xs max-h-72 overflow-y-auto pr-1">
                {recentEvents.map((ev) => {
                  const isTvEvent = ev.releaseTag.endsWith('-tv');
                  return (
                    <div
                      key={ev.eventId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-mono font-semibold ${
                            isTvEvent ? 'text-rose-300' : 'text-cyan-300'
                          }`}
                        >
                          {ev.releaseTag}
                        </span>
                        <span className="text-zinc-400">
                          · {isTvEvent ? 'Android TV' : 'Phone'}
                        </span>
                        <span className="text-zinc-500 truncate">
                          ({ev.platform})
                        </span>
                      </div>
                      <span className="shrink-0 text-zinc-400 tabular-nums">
                        {formatRelativeTime(ev.createdAtMs)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
