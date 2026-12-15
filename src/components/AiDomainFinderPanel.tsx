import React, { useState } from 'react';
import { 
  Sparkles, 
  Search, 
  ArrowRight, 
  RefreshCw, 
  CheckCircle2, 
  ShieldCheck, 
  Zap, 
  Globe, 
  Target
} from 'lucide-react';
import type { AiDomainFinderItem } from '../types';

interface AiDomainFinderPanelProps {
  onSelectDomainForSearch: (domain: string) => void;
}

const TLD_OPTIONS = ['auto', '.com', '.ai', '.io', '.dev', '.tech'];
const TONE_OPTIONS = ['Professional', 'Playful', 'Tech & SaaS', 'Short & Punchy', 'Global / Enterprise'];

export const AiDomainFinderPanel: React.FC<AiDomainFinderPanelProps> = ({
  onSelectDomainForSearch,
}) => {
  const [idea, setIdea] = useState('An AI-powered automated crypto tax and compliance assistant for DeFi traders');
  const [selectedTld, setSelectedTld] = useState('auto');
  const [tone, setTone] = useState('Tech & SaaS');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AiDomainFinderItem[]>([]);
  const [answeredByModel, setAnsweredByModel] = useState<string | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedIdea = idea.trim();
    if (!trimmedIdea) {
      setError('Please describe your business idea or product.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai-domain-finder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: trimmedIdea,
          tld: selectedTld,
          tone,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate AI domain recommendations.');
      }

      if (data && Array.isArray(data.suggestions)) {
        setSuggestions(data.suggestions);
        setAnsweredByModel(data.answeredByModel || null);
        setHasSubmitted(true);
      } else {
        throw new Error('Unexpected response format from AI Domain Finder.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const getThemeClasses = (theme: string) => {
    switch (theme) {
      case 'emerald':
        return 'from-emerald-500/10 via-teal-500/5 to-transparent border-emerald-500/30 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10';
      case 'indigo':
        return 'from-indigo-500/10 via-blue-500/5 to-transparent border-indigo-500/30 text-indigo-600 dark:text-indigo-400 bg-indigo-500/10';
      case 'amber':
        return 'from-amber-500/10 via-orange-500/5 to-transparent border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10';
      case 'cyan':
        return 'from-cyan-500/10 via-sky-500/5 to-transparent border-cyan-500/30 text-cyan-600 dark:text-cyan-400 bg-cyan-500/10';
      case 'rose':
        return 'from-rose-500/10 via-pink-500/5 to-transparent border-rose-500/30 text-rose-600 dark:text-rose-400 bg-rose-500/10';
      case 'violet':
      default:
        return 'from-violet-500/10 via-purple-500/5 to-transparent border-violet-500/30 text-violet-600 dark:text-violet-400 bg-violet-500/10';
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header & Submit-Only Form Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-slate-50/50 to-indigo-50/30 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-indigo-950/20 sm:p-8">
        <div className="space-y-2 mb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 border border-indigo-500/20 dark:text-indigo-400">
            <Target className="h-3.5 w-3.5" />
            <span>Semantic Domain Discovery</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            AI Domain Finder
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Describe your startup or project idea in plain English. Our AI analyzes market positioning, semantic relevance, and TLD fit to surface high-value brandable domains.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Describe Your Business Idea or Product <span className="text-slate-400 font-normal">(Press Ctrl/Cmd + Enter to submit)</span>
            </label>
            <textarea
              rows={3}
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g. A decentralized escrow platform for freelance software developers..."
              className="w-full rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* TLD Chips */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Target Extension (TLD)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {TLD_OPTIONS.map((tld) => (
                  <button
                    key={tld}
                    type="button"
                    onClick={() => setSelectedTld(tld)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-mono font-semibold transition-colors ${
                      selectedTld === tld
                        ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-600'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {tld}
                  </button>
                ))}
              </div>
            </div>

            {/* Tone Selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Naming Style / Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-900 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              >
                {TONE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-xs font-semibold text-white shadow-md transition-all hover:bg-indigo-500 disabled:opacity-50"
            >
              <Sparkles className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Analyzing Idea & Searching...' : 'Submit & Find Domains'}</span>
            </button>
          </div>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Results Section */}
      {loading && !hasSubmitted ? (
        <div className="py-24 text-center">
          <RefreshCw className="mx-auto h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400 mb-3" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Synthesizing domain ideas with Cloudflare AI Gateway & market context...
          </p>
        </div>
      ) : hasSubmitted && suggestions.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Generated Recommendations ({suggestions.length})
            </h2>
            <div className="flex items-center gap-2">
              {answeredByModel && (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500/10 px-2.5 py-1 text-[11px] font-mono font-medium text-indigo-600 border border-indigo-500/20 dark:text-indigo-400">
                  <ShieldCheck className="h-3 w-3" />
                  <span>Answered by: {answeredByModel}</span>
                </span>
              )}
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono hidden sm:inline">
                Click any card to check availability & pricing
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {suggestions.map((item) => {
              const themeStyle = getThemeClasses(item.accentTheme);

              return (
                <div
                  key={item.domain}
                  onClick={() => onSelectDomainForSearch(item.domain)}
                  className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/50 hover:shadow-xl cursor-pointer dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-4">
                    {/* Top Badges */}
                    <div className="flex items-start justify-between gap-2">
                      <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${themeStyle}`}>
                        {item.styleTag}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        Score {item.brandabilityScore}
                      </span>
                    </div>

                    {/* Domain Wordmark */}
                    <div>
                      <h3 className="font-display text-xl font-extrabold tracking-tight text-slate-900 group-hover:text-indigo-600 dark:text-slate-50 dark:group-hover:text-indigo-400 transition-colors font-mono">
                        {item.domain}
                      </h3>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {item.rationale}
                      </p>
                    </div>
                  </div>

                  {/* Action Link */}
                  <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Live RDAP + Pricing</span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      <span>Check Availability</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : hasSubmitted && !loading ? (
        <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-xs">
          No suggestions generated. Try refining your business idea and submitting again.
        </div>
      ) : null}
    </div>
  );
};
