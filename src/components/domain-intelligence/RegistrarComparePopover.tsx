import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, ShieldCheck } from 'lucide-react';
import type { RegistrarEstimate } from '../../services/domainApi';

interface RegistrarComparePopoverProps {
  domain: string;
  quotes: RegistrarEstimate[];
}

export const RegistrarComparePopover: React.FC<RegistrarComparePopoverProps> = ({
  domain,
  quotes,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const sortedQuotes = [...quotes].sort((a, b) => a.regPrice - b.regPrice);
  const lowestReg = sortedQuotes[0]?.regPrice ?? 0;

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <span>Compare</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={`Registrar comparison for ${domain}`}
          className="absolute left-0 z-40 mt-2 w-[312px] max-w-[calc(100vw-3rem)] rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg sm:w-[332px] dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-baseline justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {domain}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Estimated 1st-year &amp; renewal rates
              </p>
            </div>
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0 dark:text-slate-500">
              USD / yr
            </span>
          </div>

          <div className="mt-2 divide-y divide-slate-100 dark:divide-slate-800/80">
            {sortedQuotes.map((quote) => {
              const isLowest = quote.regPrice === lowestReg;
              return (
                <div
                  key={quote.registrarId}
                  className="flex items-center justify-between gap-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {quote.registrarName}
                      </span>
                      {quote.whoisPrivacyFree && (
                        <ShieldCheck
                          className="h-3.5 w-3.5 text-slate-400 shrink-0 dark:text-slate-500"
                          aria-label="Free WHOIS privacy included"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {isLowest ? (
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          Lowest 1st yr
                        </span>
                      ) : (
                        <span>{quote.promoNote || 'Standard rate'}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        ${quote.regPrice.toFixed(2)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Ren ${quote.renewPrice.toFixed(2)}
                      </div>
                    </div>

                    <a
                      href={quote.affiliateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <span>Buy</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400 dark:border-slate-800 dark:text-slate-500">
            Outbound partner links · Verify live checkout pricing at registrar.
          </p>
        </div>
      )}
    </div>
  );
};
