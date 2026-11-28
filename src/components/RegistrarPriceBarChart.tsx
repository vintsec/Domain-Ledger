import React, { useMemo, useState } from 'react';
import { REGISTRAR_MAP, RegistrarTldQuote } from '../data/domainData';

interface RegistrarPriceBarChartProps {
  quotes: RegistrarTldQuote[];
  domain: string;
  wholesale: number;
  bestQuoteId?: string;
  isRegistered?: boolean;
}

type BarSortMode = 'renew' | 'reg' | 'spread';

export const RegistrarPriceBarChart: React.FC<RegistrarPriceBarChartProps> = ({
  quotes,
  domain,
  wholesale,
  bestQuoteId,
  isRegistered = false,
}) => {
  const [sortMode, setSortMode] = useState<BarSortMode>('renew');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const items = quotes.map((quote) => {
      const regInfo = REGISTRAR_MAP[quote.registrarId];
      const primaryPrice = isRegistered ? quote.transferPrice : quote.regPrice;
      const diff = Number((quote.renewPrice - primaryPrice).toFixed(2));
      const diffPct =
        primaryPrice > 0 ? Math.round((diff / primaryPrice) * 100) : 0;
      return {
        registrarId: quote.registrarId,
        name: regInfo?.shortName ?? quote.registrarId,
        primaryPrice,
        renewPrice: quote.renewPrice,
        diff,
        diffPct,
        aboveWholesale: Number((quote.renewPrice - wholesale).toFixed(2)),
      };
    });

    items.sort((a, b) => {
      if (sortMode === 'reg') return a.primaryPrice - b.primaryPrice;
      if (sortMode === 'spread') return b.diff - a.diff;
      return a.renewPrice - b.renewPrice;
    });

    return items;
  }, [quotes, sortMode, wholesale, isRegistered]);

  const stats = useMemo(() => {
    if (chartData.length === 0) {
      return {
        minPrimary: 0,
        maxPrimary: 0,
        minRenew: 0,
        maxRenew: 0,
        maxScale: 20,
      };
    }
    const primaries = chartData.map((d) => d.primaryPrice);
    const renews = chartData.map((d) => d.renewPrice);
    const rawMax = Math.max(...primaries, ...renews, wholesale);
    const step = rawMax > 50 ? 20 : rawMax > 25 ? 10 : 5;
    const maxScale = Math.ceil((rawMax * 1.12) / step) * step;

    return {
      minPrimary: Math.min(...primaries),
      maxPrimary: Math.max(...primaries),
      minRenew: Math.min(...renews),
      maxRenew: Math.max(...renews),
      maxScale: Math.max(maxScale, 5),
    };
  }, [chartData, wholesale]);

  if (chartData.length === 0) return null;

  const activeItem =
    chartData.find((d) => d.registrarId === hoveredId) ?? chartData[0];

  const width = Math.max(920, chartData.length * 76);
  const height = 274;
  const padLeft = 50;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minWidthClass =
    chartData.length > 20
      ? 'min-w-[1780px]'
      : chartData.length > 15
        ? 'min-w-[1340px]'
        : chartData.length > 11
          ? 'min-w-[1040px]'
          : 'min-w-[660px]';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) =>
    Number((stats.maxScale * f).toFixed(2))
  );

  const getY = (val: number) =>
    padTop + plotH - (Math.min(val, stats.maxScale) / stats.maxScale) * plotH;

  const groupWidth = plotW / chartData.length;
  const barWidth = Math.min(24, Math.max(12, groupWidth * 0.28));
  const barGap = 4;

  const wholesaleY = getY(wholesale);

  return (
    <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            {isRegistered
              ? `TLD Transfer vs. Renewal Reference (${domain} is Taken)`
              : `Registration vs. Renewal Cost Comparison (${domain})`}
          </h3>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {isRegistered ? 'Transfer range ' : 'Reg range '}
              <strong className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                ${stats.minPrimary.toFixed(2)}–${stats.maxPrimary.toFixed(2)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Renew range{' '}
              <strong className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                ${stats.minRenew.toFixed(2)}–${stats.maxRenew.toFixed(2)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Wholesale{' '}
              <strong className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                ${wholesale.toFixed(2)}
              </strong>
            </span>
          </div>
        </div>

        <div
          role="group"
          aria-label="Sort bar chart registrars"
          className="flex items-center gap-1 self-start rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
        >
          {(
            [
              { key: 'renew', label: 'Lowest Renew' },
              { key: 'reg', label: isRegistered ? 'Lowest Transfer' : 'Lowest Reg' },
              { key: 'spread', label: 'Largest Jump' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setSortMode(opt.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                sortMode === opt.key
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Legend & Active Registrar Difference Readout */}
      <div className="mt-4 flex flex-col gap-2 rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/50">
        <div className="flex flex-wrap items-center gap-4 font-medium text-slate-700 dark:text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" aria-hidden="true" />
            <span>{isRegistered ? 'Transfer (+1 yr)' : '1st-Yr Registration'}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" aria-hidden="true" />
            <span>Annual Renewal</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="h-0 w-4 border-b-2 border-dashed border-slate-500"
              aria-hidden="true"
            />
            <span>Wholesale (${wholesale.toFixed(2)})</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
          <span className="font-sans font-semibold text-slate-900 dark:text-slate-100">
            {activeItem.name}:
          </span>
          <span className="text-emerald-700 dark:text-emerald-400">
            {isRegistered ? 'Transfer' : 'Reg'} ${activeItem.primaryPrice.toFixed(2)}
          </span>
          <span className="text-slate-400" aria-hidden="true">
            /
          </span>
          <span className="text-blue-700 dark:text-blue-400">
            Renew ${activeItem.renewPrice.toFixed(2)}
          </span>
          <span className="text-slate-400" aria-hidden="true">
            ·
          </span>
          <span
            className={
              activeItem.diff > 5
                ? 'font-semibold text-amber-700 dark:text-amber-400'
                : 'text-slate-600 dark:text-slate-300'
            }
          >
            {activeItem.diff >= 0 ? '+' : '-'}${Math.abs(activeItem.diff).toFixed(2)} (
            {activeItem.diffPct >= 0 ? '+' : ''}
            {activeItem.diffPct}%)
          </span>
        </div>
      </div>

      {/* Grouped Bar Chart SVG */}
      <div className="mt-3 w-full overflow-x-auto pb-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className={`h-auto w-full ${minWidthClass} select-none`}
          role="img"
          aria-label={`Bar chart comparing ${isRegistered ? 'transfer' : 'registration'} and renewal fees across registrars for ${domain}`}
          onMouseLeave={() => setHoveredId(null)}
        >
          {/* Y-Axis Gridlines */}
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

          {/* Wholesale Floor Reference Line */}
          {wholesale > 0 && wholesale <= stats.maxScale && (
            <line
              x1={padLeft}
              y1={wholesaleY}
              x2={width - padRight}
              y2={wholesaleY}
              stroke="#64748b"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          )}

          {/* Registrar Bar Groups */}
          {chartData.map((item, idx) => {
            const centerX = padLeft + groupWidth * (idx + 0.5);
            const regX = centerX - barWidth - barGap / 2;
            const renewX = centerX + barGap / 2;
            const baselineY = padTop + plotH;

            const regY = getY(item.primaryPrice);
            const regH = Math.max(2, baselineY - regY);

            const renewY = getY(item.renewPrice);
            const renewH = Math.max(2, baselineY - renewY);

            const isHovered = activeItem.registrarId === item.registrarId;
            const isBest = item.registrarId === bestQuoteId;

            return (
              <g
                key={item.registrarId}
                onMouseEnter={() => setHoveredId(item.registrarId)}
                onClick={() => setHoveredId(item.registrarId)}
                className="cursor-pointer"
              >
                {/* Subtle hover column highlight */}
                <rect
                  x={padLeft + groupWidth * idx + 4}
                  y={padTop}
                  width={Math.max(groupWidth - 8, 10)}
                  height={plotH}
                  rx="6"
                  className={
                    isHovered
                      ? 'fill-slate-200/55 dark:fill-slate-800/60'
                      : 'fill-transparent'
                  }
                />

                {/* 1st-Year Registration or Transfer Bar */}
                <rect
                  x={regX}
                  y={regY}
                  width={barWidth}
                  height={regH}
                  rx="3"
                  className="fill-emerald-600 transition-opacity dark:fill-emerald-500"
                  opacity={hoveredId && !isHovered ? 0.65 : 1}
                />

                {/* Renewal Bar */}
                <rect
                  x={renewX}
                  y={renewY}
                  width={barWidth}
                  height={renewH}
                  rx="3"
                  className="fill-blue-600 transition-opacity dark:fill-blue-500"
                  opacity={hoveredId && !isHovered ? 0.65 : 1}
                />

                {/* Value Labels Above Bars */}
                <text
                  x={regX + barWidth / 2}
                  y={regY - 5}
                  textAnchor="middle"
                  className="fill-emerald-700 font-mono text-[10px] font-medium dark:fill-emerald-400"
                >
                  ${item.primaryPrice.toFixed(0)}
                </text>
                <text
                  x={renewX + barWidth / 2}
                  y={renewY - 5}
                  textAnchor="middle"
                  className="fill-blue-700 font-mono text-[10px] font-semibold dark:fill-blue-400"
                >
                  ${item.renewPrice.toFixed(0)}
                </text>

                {/* Registrar Name X-Axis Label */}
                <text
                  x={centerX}
                  y={baselineY + 16}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isHovered || isBest
                      ? 'fill-slate-900 font-semibold dark:fill-slate-50'
                      : 'fill-slate-600 dark:fill-slate-400'
                  }`}
                >
                  {item.name}
                </text>

                {/* Spread Sub-Label */}
                <text
                  x={centerX}
                  y={baselineY + 30}
                  textAnchor="middle"
                  className={`font-mono text-[10px] ${
                    item.diff > 5
                      ? 'fill-amber-700 dark:fill-amber-400'
                      : 'fill-slate-400 dark:fill-slate-500'
                  }`}
                >
                  {item.diff > 0 ? `+$${item.diff.toFixed(2)}` : 'Flat'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
