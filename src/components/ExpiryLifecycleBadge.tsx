import React from 'react';
import { Calendar, ShieldAlert, Lock, Clock } from 'lucide-react';

export interface ExpiryData {
  domain: string;
  expiryDate: string;
  daysRemaining: number;
  registrar: string;
  statuses: string[];
  nameservers: string[];
  transferLock: boolean;
  lifecycleStage: 'registered' | 'grace_period' | 'redemption' | 'pending_delete' | 'final_countdown' | 'available' | 'unknown';
  dataSource: 'rdap' | 'whois' | 'restricted';
  note?: string;
}

interface ExpiryLifecycleBadgeProps {
  data?: ExpiryData;
  isLoading?: boolean;
}

export const ExpiryLifecycleBadge: React.FC<ExpiryLifecycleBadgeProps> = ({
  data,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/60 text-slate-400 text-xs animate-pulse">
        <Clock className="w-3.5 h-3.5 animate-spin text-emerald-400" />
        <span>Checking lifecycle & expiry...</span>
      </div>
    );
  }

  if (!data) return null;

  const getStageBadgeStyle = (stage: ExpiryData['lifecycleStage']) => {
    switch (stage) {
      case 'available':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'final_countdown':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/35 animate-pulse';
      case 'pending_delete':
      case 'redemption':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      case 'grace_period':
        return 'bg-violet-500/10 text-violet-400 border-violet-500/30';
      case 'registered':
      default:
        return 'bg-slate-800/80 text-slate-300 border-slate-700/60';
    }
  };

  const formatStageLabel = (stage: ExpiryData['lifecycleStage']) => {
    switch (stage) {
      case 'available': return 'Available to Register';
      case 'final_countdown': return 'Expiring Today / Final 24h';
      case 'pending_delete': return 'Pending Delete';
      case 'redemption': return 'Redemption Period';
      case 'grace_period': return 'Grace Period';
      case 'registered': return 'Active Registration';
      case 'unknown': default: return 'Status Unknown';
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-medium ${getStageBadgeStyle(data.lifecycleStage)}`}>
        <ShieldAlert className="w-3.5 h-3.5" />
        <span>{formatStageLabel(data.lifecycleStage)}</span>
      </span>

      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/90 text-slate-200 border border-slate-800 font-mono">
        <Calendar className="w-3.5 h-3.5 text-emerald-400" />
        <span>{data.expiryDate}</span>
        {data.daysRemaining >= 0 && (
          <span className="text-slate-400 text-[11px]">({data.daysRemaining}d left)</span>
        )}
      </span>

      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900/90 text-slate-300 border border-slate-800">
        <Lock className={`w-3 h-3 ${data.transferLock ? 'text-amber-400' : 'text-slate-500'}`} />
        <span className="truncate max-w-[120px]">{data.registrar}</span>
      </span>

      <span className="text-[10px] text-slate-500 uppercase tracking-wide bg-slate-900/40 px-1.5 py-0.5 rounded border border-slate-800/80">
        Source: {data.dataSource}
      </span>

      {data.note && (
        <p className="w-full text-[11px] text-amber-400/90 italic mt-0.5">{data.note}</p>
      )}
    </div>
  );
};
