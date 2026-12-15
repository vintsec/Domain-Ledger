import React, { useState, useEffect, useCallback } from 'react';
import { 
  Sparkles, 
  Search, 
  SlidersHorizontal, 
  Heart, 
  ArrowRight, 
  RefreshCw, 
  CheckCircle2, 
  ShieldCheck, 
  Zap, 
  HelpCircle,
  X
} from 'lucide-react';
import type { AiSuggestionItem } from '../types';

interface AiSuggestionsPanelProps {
  onSelectDomainForSearch: (slug: string, suggestedTlds: string[]) => void;
  watchlistDomains: string[];
}

const NAMELIX_STYLES = [
  { id: 'auto', label: 'Auto (Recommended)', desc: 'Balanced blend across all creative styles', example: 'Stripe, Velo, Meta' },
  { id: 'brandable', label: 'Brandable', desc: 'Catchy, modern invented words with high recall', example: 'Google, Rolex, Hulu' },
  { id: 'evocative', label: 'Evocative', desc: 'Metaphorical or symbolic names suggesting a feeling', example: 'RedBull, Amazon, Explorer' },
  { id: 'compound', label: 'Compound Words', desc: 'Two meaningful words merged together', example: 'FedEx, YouTube, Cloudflare' },
  { id: 'alternate', label: 'Alternate Spelling', desc: 'Deliberate creative spelling adjustments', example: 'Lyft, Fiverr, Tumblr' },
  { id: 'real', label: 'Real Words', desc: 'Dictionary words adapted to tech and SaaS', example: 'Apple, Notion, Slack' },
  { id: 'phrase', label: 'Short Phrase', desc: 'Action-oriented 2-3 word brand statements', example: 'Dollar Shave Club' },
] as const;

export const AiSuggestionsPanel: React.FC<AiSuggestionsPanelProps> = ({
  onSelectDomainForSearch,
  watchlistDomains,
}) => {
  const [keywords, setKeywords] = useState('cloud, ledger, security');
  const [description, setDescription] = useState('High-performance financial infrastructure and encrypted ledger tools');
  const [style, setStyle] = useState<string>('auto');
  const [randomness, setRandomness] = useState<'low' | 'medium' | 'high'>('medium');
  const [maxLength, setMaxLength] = useState<number>(12);
  const [blacklist, setBlacklist] = useState<string>('');
  
  const [controlsOpen, setControlsOpen] = useState(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AiSuggestionItem[]>([]);
  const [likedNames, setLikedNames] = useState<string[]>([]);
  const [hasGenerated, setHasGenerated] = useState(false);

  const handleGenerate = useCallback(async (customLiked?: string[]) => {
    if (!keywords.trim() && (!customLiked || customLiked.length === 0)) {
      setError('Please enter seed keywords or have liked names to generate suggestions.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai-suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          keywords: keywords.trim(),
          description: description.trim(),
          style,
          randomness,
          maxLength,
          blacklist: blacklist.trim(),
          likedNames: customLiked ?? likedNames,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to generate AI domain suggestions.');
      }

      if (data && Array.isArray(data.suggestions)) {
        setSuggestions(data.suggestions);
        setHasGenerated(true);
      } else {
        throw new Error('Invalid response structure from AI generator.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [keywords, description, style, randomness, maxLength, blacklist, likedNames]);

  useEffect(() => {
    // Initial auto-generation on mount
    void handleGenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleLikeName = (e: React.MouseEvent, name: string) => {
    e.stopPropagation();
    setLikedNames((prev) => {
      const exists = prev.includes(name);
      if (exists) {
        return prev.filter((n) => n !== name);
      }
      return [...prev, name];
    });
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
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-slate-50/50 to-indigo-50/30 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900/90 dark:to-indigo-950/20 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-600 border border-indigo-500/20 dark:text-indigo-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Namelix-Style AI Name Generator</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
              AI Domain Suggestions
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              Transform your business concept and seed keywords into 18 highly brandable, phonetically optimized domain names with instant multi-TLD availability routing.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setControlsOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <SlidersHorizontal className="h-4 w-4 text-indigo-500" />
              <span>{controlsOpen ? 'Hide Advanced Options' : 'Style & Controls'}</span>
            </button>
          </div>
        </div>

        {/* Input Form Card */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Seed Keywords
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder="e.g. cloud, ledger, pay, ai"
                className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Business Pitch / Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Encrypted financial infrastructure for web3"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2 flex items-end">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGenerate()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-all hover:bg-indigo-500 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Generating...' : 'Generate'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Namelix Controls Drawer */}
        {controlsOpen && (
          <div className="mt-6 border-t border-slate-200/80 pt-6 space-y-6 dark:border-slate-800 animate-fade-in">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
                Select Naming Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {NAMELIX_STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStyle(s.id)}
                    className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                      style === s.id
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30 dark:border-indigo-500 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{s.label}</span>
                      {style === s.id && <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />}
                    </div>
                    <span className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{s.desc}</span>
                    <span className="mt-2 text-[10px] font-mono text-indigo-600/80 dark:text-indigo-400/80">Like: {s.example}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Randomness / Creativity
                </label>
                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 w-full dark:border-slate-800 dark:bg-slate-950">
                  {(['low', 'medium', 'high'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setRandomness(lvl)}
                      className={`flex-1 rounded-lg py-1.5 text-xs font-semibold capitalize transition-colors ${
                        randomness === lvl
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Max Slug Length: <span className="font-mono text-indigo-600 dark:text-indigo-400">{maxLength} chars</span>
                  </label>
                </div>
                <input
                  type="range"
                  min={5}
                  max={20}
                  value={maxLength}
                  onChange={(e) => setMaxLength(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Exclude Words / Suffixes
                </label>
                <input
                  type="text"
                  value={blacklist}
                  onChange={(e) => setBlacklist(e.target.value)}
                  placeholder="e.g. app, hub, io"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder-slate-400 shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Favorites Learning Loop Banner */}
      {likedNames.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-900/50 dark:bg-indigo-950/20">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-600 dark:text-indigo-400">
              <Heart className="h-4 w-4 fill-indigo-600 dark:fill-indigo-400" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {likedNames.length} brand{likedNames.length > 1 ? 's' : ''} saved for stylistic tuning
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                {likedNames.join(', ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate(likedNames)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-500 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Regenerate Similar Names</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Brand Card Grid */}
      {loading && !hasGenerated ? (
        <div className="py-24 text-center">
          <RefreshCw className="mx-auto h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400 mb-3" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Synthesizing brandable domain names and phonetic vectors...
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {suggestions.map((item) => {
            const isLiked = likedNames.includes(item.name);
            const themeStyle = getThemeClasses(item.accentTheme);

            return (
              <div
                key={item.slug}
                onClick={() => onSelectDomainForSearch(item.slug, item.suggestedTlds)}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/50 hover:shadow-xl cursor-pointer dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Top Badge & Like Button */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${themeStyle}`}>
                      {item.styleTag}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-mono font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      Score {item.brandabilityScore}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => toggleLikeName(e, item.name)}
                    aria-label="Like brand suggestion"
                    className={`rounded-full p-2 transition-colors ${
                      isLiked
                        ? 'bg-rose-500/10 text-rose-500 dark:bg-rose-950/50 dark:text-rose-400'
                        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isLiked ? 'fill-rose-500' : ''}`} />
                  </button>
                </div>

                {/* Center Wordmark Preview */}
                <div className="py-6 text-center">
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 group-hover:text-indigo-600 dark:text-slate-50 dark:group-hover:text-indigo-400 transition-colors">
                    {item.name}
                  </h3>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 px-2">
                    {item.tagline}
                  </p>
                </div>

                {/* Bottom TLD Preview Pills & Action */}
                <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {item.suggestedTlds.map((tld: string) => (
                      <span
                        key={tld}
                        className="rounded-lg border border-slate-200/80 bg-slate-50 px-2 py-1 text-[11px] font-mono font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                      >
                        {item.slug}{tld}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400 pt-1">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">Instant RDAP Check</span>
                    <span className="inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                      <span>Check</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
