import React, { useMemo, useState } from 'react';
import { Calendar, Info, TrendingUp } from 'lucide-react';
import {
  REGISTRAR_MAP,
  TLD_DATA,
  TLD_MAP,
  TldRecord,
  getHistoricalRenewalChangePct,
} from '../data/domainData';

interface HistoricalCostChartProps {
  selectedTld: string;
  onSelectTld: (tld: string) => void;
}

type ChartMode = 'market' | 'registrars';

export const HistoricalCostChart: React.FC<HistoricalCostChartProps> = ({
  selectedTld,
  onSelectTld,
}) => {
  const [mode, setMode] = useState<ChartMode>('market');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const record: TldRecord = TLD_MAP[selectedTld] ?? TLD_DATA[0];
  const history = record.history;

  // Derive historical per-registrar renewal curves anchored on each registrar's 2026 renewal price
  // and the TLD's historical wholesale trajectory.
  const registrarCurves = useMemo(() => {
    const targetIds = ['cloudflare', 'porkbun', 'spaceship', 'namecheap', 'godaddy', 'namecom'];
    const colors = ['#0284c7', '#059669', '#7c3aed', '#d97706', '#dc2626', '#db2777'];
    const lastMarketRenew = history[history.length - 1]?.avgRenew || 1;
    const firstMarketRenew = history[0]?.avgRenew || 1;

    return targetIds
      .map((id, idx) => {
        const quote = record.quotes.find((q) => q.registrarId === id);
        if (!quote) return null;
        const regInfo = REGISTRAR_MAP[id];
        const ratioToMarket = quote.renewPrice / lastMarketRenew;

        const points = history.map((pt, yearIdx) => {
          const t = yearIdx / (history.length - 1);
          // At-cost registrars (Cloudflare) stay tight to wholesale + ICANN fee
          if (id === 'cloudflare') {
            return {
              year: pt.year,
              value: Number((pt.wholesale + record.icannFee).toFixed(2)),
            };
          }
          const blendedMultiplier = 0.92 * (firstMarketRenew / lastMarketRenew) + (1 - 0.92 * (firstMarketRenew / lastMarketRenew)) * t;
          const historicalVal =
            yearIdx === history.length - 1
              ? quote.renewPrice
              : Number((pt.avgRenew * (0.3 + 0.7 * ratioToMarket) * (0.97 + 0.03 * blendedMultiplier)).toFixed(2));
          return { year: pt.year, value: historicalVal };
        });

        return {
          id,
          name: regInfo?.shortName ?? id,
          color: colors[idx % colors.length],
          points,
        };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  }, [history, record]);

  const { minY, maxY } = useMemo(() => {
    const allVals: number[] = [];
    if (mode === 'market') {
      for (const pt of history) {
        allVals.push(pt.avgReg, pt.avgRenew, pt.wholesale);
      }
    } else {
      for (const curve of registrarCurves) {
        for (const pt of curve.points) {
          allVals.push(pt.value);
        }
      }
    }
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const pad = Math.max((rawMax - rawMin) * 0.16, 1.5);
    return {
      minY: Math.max(0, Math.floor((rawMin - pad) * 2) / 2),
      maxY: Math.ceil((rawMax + pad) * 2) / 2,
    };
  }, [history, mode, registrarCurves]);

  const width = 760;
  const height = 290;
  const padLeft = 52;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    padLeft + (idx / Math.max(history.length - 1, 1)) * plotW;

  const getY = (val: number) => {
    const range = Math.max(maxY - minY, 1);
    return padTop + plotH - ((val - minY) / range) * plotH;
  };

  const buildPolyline = (values: number[]) =>
    values.map((v, idx) => `${getX(idx).toFixed(1)},${getY(v).toFixed(1)}`).join(' ');

  const buildAreaPath = (values: number[]) => {
    if (values.length === 0) return '';
    const linePts = values
      .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(' ');
    const bottomY = (padTop + plotH).toFixed(1);
    return `${linePts} L ${getX(values.length - 1).toFixed(1)} ${bottomY} L ${getX(0).toFixed(1)} ${bottomY} Z`;
  };

  const yTicks = useMemo(() => {
    const steps = 4;
    const ticks: number[] = [];
    for (let i = 0; i <= steps; i++) {
      ticks.push(Number((minY + ((maxY - minY) * i) / steps).toFixed(2)));
    }
    return ticks;
  }, [minY, maxY]);

  const activeIdx = hoveredIdx !== null ? hoveredIdx : history.length - 1;
  const activePoint = history[activeIdx];
  const firstPoint = history[0];
  const latestPoint = history[history.length - 1];
  const renewalChangePct = getHistoricalRenewalChangePct(record);
  const avgMarkupPct =
    latestPoint.wholesale > 0
      ? Math.round(((latestPoint.avgRenew - latestPoint.wholesale) / latestPoint.wholesale) * 100)
      : 0;

  const eventMilestones = history.filter((pt) => Boolean(pt.eventNote));

  return (
    <section
      id="history"
      aria-labelledby="history-heading"
      className="border-t border-slate-200 pt-10 dark:border-slate-800"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            9-Year Pricing Telemetry · {record.registry}
          </p>
          <h2
            id="history-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50"
          >
            Historical Registration &amp; Renewal Costs ({record.tld})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <span className="whitespace-nowrap">Extension</span>
            <select
              value={record.tld}
              onChange={(e) => {
                setHoveredIdx(null);
                onSelectTld(e.target.value);
              }}
              aria-label="Select TLD for historical cost chart"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {TLD_DATA.map((item) => (
                <option key={item.tld} value={item.tld}>
                  {item.tld} ({item.category})
                </option>
              ))}
            </select>
          </label>

          <div
            role="group"
            aria-label="Chart comparison mode"
            className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setMode('market')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'market'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Reg vs. Renew vs. Wholesale
            </button>
            <button
              type="button"
              onClick={() => setMode('registrars')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === 'registrars'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              By Registrar Renewal
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI strip */}
      <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
        <div className="bg-white p-4 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">2018 Avg Renewal</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            ${firstPoint.avgRenew.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Reg ${firstPoint.avgReg.toFixed(2)} · Base ${firstPoint.wholesale.toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">2026 Avg Renewal</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            ${latestPoint.avgRenew.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Reg ${latestPoint.avgReg.toFixed(2)} · Base ${latestPoint.wholesale.toFixed(2)}
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">8-Year Renewal Change</div>
          <div
            className={`mt-1 flex items-center gap-1.5 font-mono text-xl font-semibold tabular-nums ${
              renewalChangePct >= 20
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-900 dark:text-slate-50'
            }`}
          >
            <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {renewalChangePct > 0 ? '+' : ''}
              {renewalChangePct}%
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            2018 through 2026 retail renewal
          </div>
        </div>

        <div className="bg-white p-4 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Avg Retail Markup</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            +{avgMarkupPct}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Over ${latestPoint.wholesale.toFixed(2)} registry wholesale
          </div>
        </div>
      </div>

      {/* Chart + Right-side Historical Inspector */}
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          {/* Legend */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            {mode === 'market' ? (
              <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-4 bg-blue-600" aria-hidden="true" />
                  <span>Avg Renewal</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-4 bg-emerald-600" aria-hidden="true" />
                  <span>Avg 1st-Year Reg</span>
                </span>
                <span className="flex items-center gap-2">
                  <span
                    className="h-0.5 w-4 border-b-2 border-dashed border-slate-500"
                    aria-hidden="true"
                  />
                  <span>Registry Wholesale</span>
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                {registrarCurves.map((curve) => (
                  <span key={curve.id} className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 rounded-xs"
                      style={{ backgroundColor: curve.color }}
                      aria-hidden="true"
                    />
                    <span>{curve.name}</span>
                  </span>
                ))}
              </div>
            )}

            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              Hover year to inspect · USD/yr
            </span>
          </div>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-auto w-full min-w-[540px] select-none"
              role="img"
              aria-label={`Historical domain pricing chart for ${record.tld} from 2018 to 2026`}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {/* Horizontal Gridlines & Y Labels */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-500 font-mono text-[11px] dark:fill-slate-400"
                    >
                      ${tick.toFixed(0)}
                    </text>
                  </g>
                );
              })}

              {/* X Axis Year Labels */}
              {history.map((pt, idx) => (
                <text
                  key={pt.year}
                  x={getX(idx)}
                  y={height - 10}
                  textAnchor="middle"
                  className={`font-mono text-[11px] ${
                    activeIdx === idx
                      ? 'fill-slate-900 font-semibold dark:fill-slate-50'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {pt.year}
                </text>
              ))}

              {/* Active Vertical Crosshair */}
              <line
                x1={getX(activeIdx)}
                y1={padTop}
                x2={getX(activeIdx)}
                y2={padTop + plotH}
                stroke="currentColor"
                className="text-slate-300 dark:text-slate-700"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {mode === 'market' ? (
                <>
                  {/* Subtle area fill under Avg Renewal */}
                  <path
                    d={buildAreaPath(history.map((p) => p.avgRenew))}
                    className="fill-blue-600/8 dark:fill-blue-400/10"
                  />

                  {/* Wholesale dashed line */}
                  <polyline
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                    points={buildPolyline(history.map((p) => p.wholesale))}
                  />

                  {/* Avg 1st-Year Reg line */}
                  <polyline
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2.25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={buildPolyline(history.map((p) => p.avgReg))}
                  />

                  {/* Avg Renewal line */}
                  <polyline
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={buildPolyline(history.map((p) => p.avgRenew))}
                  />

                  {/* Data point markers for active year */}
                  <circle
                    cx={getX(activeIdx)}
                    cy={getY(activePoint.avgRenew)}
                    r="4.5"
                    className="fill-blue-600 stroke-white dark:stroke-slate-900"
                    strokeWidth="2"
                  />
                  <circle
                    cx={getX(activeIdx)}
                    cy={getY(activePoint.avgReg)}
                    r="4.5"
                    className="fill-emerald-600 stroke-white dark:stroke-slate-900"
                    strokeWidth="2"
                  />
                  <circle
                    cx={getX(activeIdx)}
                    cy={getY(activePoint.wholesale)}
                    r="4"
                    className="fill-slate-500 stroke-white dark:stroke-slate-900"
                    strokeWidth="2"
                  />
                </>
              ) : (
                <>
                  {registrarCurves.map((curve) => (
                    <g key={curve.id}>
                      <polyline
                        fill="none"
                        stroke={curve.color}
                        strokeWidth="2.25"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={buildPolyline(curve.points.map((p) => p.value))}
                      />
                      <circle
                        cx={getX(activeIdx)}
                        cy={getY(curve.points[activeIdx].value)}
                        r="4"
                        fill={curve.color}
                        className="stroke-white dark:stroke-slate-900"
                        strokeWidth="1.5"
                      />
                    </g>
                  ))}
                </>
              )}

              {/* Invisible interactive hover columns */}
              {history.map((pt, idx) => {
                const colWidth = plotW / history.length;
                return (
                  <rect
                    key={pt.year}
                    x={getX(idx) - colWidth / 2}
                    y={padTop}
                    width={colWidth}
                    height={plotH + 24}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                  />
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Side: Year Breakdown & Registry Events */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-50">
                <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
                <span className="font-mono">{activePoint.year} Snapshot</span>
              </div>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {record.tld}
              </span>
            </div>

            {mode === 'market' ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Average Renewal</dt>
                  <dd className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    ${activePoint.avgRenew.toFixed(2)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Average 1st-Year Reg</dt>
                  <dd className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    ${activePoint.avgReg.toFixed(2)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Registry Wholesale</dt>
                  <dd className="font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                    ${activePoint.wholesale.toFixed(2)}
                  </dd>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800">
                  <dt className="text-slate-600 dark:text-slate-400">Renewal vs. Reg Spread</dt>
                  <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100">
                    +${Math.max(0, activePoint.avgRenew - activePoint.avgReg).toFixed(2)}/yr
                  </dd>
                </div>
              </dl>
            ) : (
              <dl className="mt-4 space-y-2.5 text-sm">
                {registrarCurves.map((curve) => (
                  <div key={curve.id} className="flex items-center justify-between">
                    <dt className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="h-2 w-2 rounded-xs"
                        style={{ backgroundColor: curve.color }}
                        aria-hidden="true"
                      />
                      <span>{curve.name}</span>
                    </dt>
                    <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                      ${curve.points[activeIdx].value.toFixed(2)}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Info className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Registry &amp; Pricing Milestones</span>
            </h3>
            {eventMilestones.length > 0 ? (
              <ul className="mt-2.5 space-y-2 text-xs text-slate-600 dark:text-slate-400">
                {eventMilestones.slice(-3).map((ev) => (
                  <li key={ev.year} className="flex gap-2">
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {ev.year}
                    </span>
                    <span>{ev.eventNote}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {record.description}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
