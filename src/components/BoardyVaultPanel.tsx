import React, { useState, useEffect, useRef } from 'react';
import {
  Briefcase,
  Search,
  ExternalLink,
  Copy,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Building,
  Coins,
  FileText,
  Bot,
  ArrowRight,
  Upload,
  Check,
} from 'lucide-react';

export interface VaultDomainItem {
  id: string;
  domain: string;
  tld: string;
  status: 'Owned' | 'Target / Premium';
  registrar?: string;
  targetPriceUsd?: number;
  notes?: string;
  addedAt: string;
}

interface BoardyVaultPanelProps {
  onSelectDomainForSearch: (domain: string) => void;
}

const VAULT_STORAGE_KEY = 'tldcheap_boardy_vault_v1';

const DEFAULT_VAULT_ITEMS: VaultDomainItem[] = [
  {
    id: 'vault-1',
    domain: 'cloudledger.ai',
    tld: '.ai',
    status: 'Owned',
    registrar: 'Spaceship',
    targetPriceUsd: 2500,
    notes: 'Core enterprise SaaS infrastructure brand. Clean RDAP record.',
    addedAt: new Date().toISOString(),
  },
  {
    id: 'vault-2',
    domain: 'payvault.dev',
    tld: '.dev',
    status: 'Target / Premium',
    registrar: 'Namecheap',
    targetPriceUsd: 120,
    notes: 'Developer SDK payment gateway wrapper domain.',
    addedAt: new Date().toISOString(),
  },
];

export const BoardyVaultPanel: React.FC<BoardyVaultPanelProps> = ({ onSelectDomainForSearch }) => {
  const [vaultDomains, setVaultDomains] = useState<VaultDomainItem[]>(() => {
    try {
      const raw = localStorage.getItem(VAULT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_VAULT_ITEMS;
  });

  // New domain form inputs
  const [newDomainInput, setNewDomainInput] = useState('');
  const [newStatus, setNewStatus] = useState<'Owned' | 'Target / Premium'>('Owned');
  const [newRegistrar, setNewRegistrar] = useState('Spaceship');
  const [newPrice, setNewPrice] = useState<string>('');
  const [newNotes, setNewNotes] = useState('');

  // Bulk import state
  const [bulkImportText, setBulkImportText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Boardy Mode: 'sell' vs 'buy'
  const [boardyMode, setBoardyMode] = useState<'sell' | 'buy'>('sell');
  const [selectedVaultIds, setSelectedVaultIds] = useState<Set<string>>(
    new Set(vaultDomains.map((v) => v.id))
  );

  // Brief generator state
  const [briefContext, setBriefContext] = useState(
    'Seeking strategic buyer / warm introduction for high-value AI and cloud infrastructure domain assets.'
  );
  const [generatedBrief, setGeneratedBrief] = useState<string>('');
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(vaultDomains));
    } catch {
      // ignore
    }
  }, [vaultDomains]);

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newDomainInput.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!clean || !clean.includes('.')) {
      showToast('Please enter a valid domain name (e.g. mybrand.ai).');
      return;
    }

    const dotIdx = clean.lastIndexOf('.');
    const tld = dotIdx >= 0 ? clean.slice(dotIdx) : '.com';

    const newItem: VaultDomainItem = {
      id: `${clean}-${Date.now()}`,
      domain: clean,
      tld,
      status: newStatus,
      registrar: newRegistrar.trim() || undefined,
      targetPriceUsd: newPrice ? Number(newPrice) : undefined,
      notes: newNotes.trim() || undefined,
      addedAt: new Date().toISOString(),
    };

    setVaultDomains((prev) => [newItem, ...prev]);
    setSelectedVaultIds((prev) => new Set(prev).add(newItem.id));
    setNewDomainInput('');
    setNewNotes('');
    setNewPrice('');
    showToast(`Added ${clean} to Domain Vault.`);
  };

  const handleRemoveDomain = (id: string) => {
    setVaultDomains((prev) => prev.filter((v) => v.id !== id));
    setSelectedVaultIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    showToast('Removed domain from vault.');
  };

  const handleToggleSelect = (id: string) => {
    setSelectedVaultIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkImport = () => {
    const lines = bulkImportText
      .split(/[\n,\r\s;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('.'));

    if (lines.length === 0) {
      showToast('No valid domains found in paste/import.');
      return;
    }

    const addedIds = new Set<string>();
    const newItems: VaultDomainItem[] = [];

    for (const line of lines) {
      if (vaultDomains.some((v) => v.domain === line)) continue;
      const dotIdx = line.lastIndexOf('.');
      const tld = dotIdx >= 0 ? line.slice(dotIdx) : '.com';
      const id = `${line}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      addedIds.add(id);
      newItems.push({
        id,
        domain: line,
        tld,
        status: 'Owned',
        registrar: 'Imported',
        addedAt: new Date().toISOString(),
      });
    }

    if (newItems.length > 0) {
      setVaultDomains((prev) => [...newItems, ...prev]);
      setSelectedVaultIds((prev) => {
        const next = new Set(prev);
        for (const id of addedIds) next.add(id);
        return next;
      });
      setBulkImportText('');
      showToast(`Successfully imported ${newItems.length} domains into Vault.`);
    } else {
      showToast('All imported domains already exist in your Vault.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setBulkImportText(content.slice(0, 15000));
        showToast(`Loaded ${file.name}. Click "Import Domains" below.`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Generate Boardy Brief via backend LLM or deterministic fallback
  const handleGenerateBrief = async () => {
    setGeneratingBrief(true);
    const activeDomains = vaultDomains.filter((v) => selectedVaultIds.has(v.id));

    if (activeDomains.length === 0) {
      showToast('Please select at least one domain from your Vault to generate a Boardy brief.');
      setGeneratingBrief(false);
      return;
    }

    try {
      const systemPrompt = `You are an expert Domain Broker and AI Executive Communications Agent. Generate a highly professional, concise, ready-to-paste executive brief for Boardy (boardy.ai) warm introductions.
Mode: ${boardyMode === 'sell' ? 'Sell My Domain (Asset Liquidity & Buyer Match)' : 'Buy / Acquire Domain (Strategic Acquisition & Broker Intro)'}.
Context: ${briefContext}
Domains: ${activeDomains.map((d) => `${d.domain} (${d.status}, Registrar: ${d.registrar || 'N/A'}, Target: $${d.targetPriceUsd || 'Open'})`).join(', ')}`;

      const userPrompt = `Draft the Boardy warm-intro brief structured with:
1. Executive Summary
2. Target Asset Inventory
3. Strategic Value / Moat Thesis
4. Desired Counterparty / Warm Intro Profile`;

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          taskType: 'fast_summary',
        }),
      });

      const data = await res.json();
      if (res.ok && data?.ok && data.reply) {
        setGeneratedBrief(data.reply);
        showToast('Boardy brief generated successfully.');
      } else {
        throw new Error('AI gateway returned non-ok');
      }
    } catch {
      // Deterministic fallback brief
      const listStr = activeDomains.map((d) => `- ${d.domain} [${d.status}] (Asking/Budget: $${d.targetPriceUsd || 'Open'})`).join('\n');
      const fallback = `BOARDY EXECUTIVE WARM-INTRO BRIEF
Mode: ${boardyMode === 'sell' ? 'Domain Liquidity & Asset Sale' : 'Strategic Domain Acquisition'}
Context: ${briefContext}

ASSET INVENTORY:
${listStr}

OBJECTIVE:
Facilitate targeted warm introductions to vetted buyers/founders seeking premium category naming and digital real estate assets.
Managed securely via TLDCheap Domain Vault.`;
      setGeneratedBrief(fallback);
      showToast('Generated brief via offline template fallback.');
    } finally {
      setGeneratingBrief(false);
    }
  };

  const handleCopyBrief = () => {
    if (!generatedBrief) return;
    navigator.clipboard.writeText(generatedBrief);
    showToast('Copied Boardy brief to clipboard.');
  };

  return (
    <div className="space-y-8">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-xs font-medium text-slate-100 shadow-xl backdrop-blur-sm dark:border-slate-600 dark:bg-slate-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-6 text-white shadow-sm dark:border-slate-800 sm:p-8">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">
              <Briefcase className="h-3.5 w-3.5" />
              Domain Vault & Boardy Integration
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-300">Warm Introductions & AI Agent Briefs</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-white">
            Manage Your Domain Portfolio & Connect to Boardy
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Store owned or target domains, structure your acquisition or liquidity thesis, and generate ready-to-paste executive briefs for Boardy AI warm introductions.
          </p>
        </div>
      </div>

      {/* Main Grid: Vault Management (Left) + Boardy Brief Generator (Right) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Vault Inventory & Add / Import (7 cols) */}
        <div className="space-y-6 lg:col-span-7">
          {/* Add Domain Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Plus className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
              Add Domain to Vault
            </h2>

            <form onSubmit={handleAddDomain} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Domain Name *
                  </label>
                  <input
                    type="text"
                    value={newDomainInput}
                    onChange={(e) => setNewDomainInput(e.target.value)}
                    placeholder="e.g. brand.ai"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-cyan-500 focus:outline-hidden dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Vault Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="Owned">Owned (Selling / Holding)</option>
                    <option value="Target / Premium">Target / Premium (Acquiring)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Registrar / Venue
                  </label>
                  <input
                    type="text"
                    value={newRegistrar}
                    onChange={(e) => setNewRegistrar(e.target.value)}
                    placeholder="e.g. Spaceship, Afternic"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Target / Asking Price ($ USD)
                  </label>
                  <input
                    type="number"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="e.g. 2500"
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Internal Notes / Thesis
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="e.g. Premium exact match keyword, clean history..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-cyan-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-cyan-500 dark:bg-cyan-600 dark:hover:bg-cyan-500"
              >
                Save to Domain Vault
              </button>
            </form>
          </div>

          {/* Optional Bulk Import Box */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Upload className="h-4 w-4 text-slate-500" />
                Bulk Import / Paste Domains
              </h2>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-cyan-600 hover:underline dark:text-cyan-400"
              >
                Upload CSV / TXT
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
            <textarea
              rows={3}
              value={bulkImportText}
              onChange={(e) => setBulkImportText(e.target.value)}
              placeholder="Paste domain list separated by commas or newlines..."
              className="w-full rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {bulkImportText && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleBulkImport}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                >
                  Import Domains into Vault
                </button>
              </div>
            )}
          </div>

          {/* Vault Domains List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Stored Vault Inventory ({vaultDomains.length})
              </h2>
              <span className="text-xs text-slate-400">
                {selectedVaultIds.size} selected for Boardy brief
              </span>
            </div>

            {vaultDomains.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Your Domain Vault is empty.</p>
            ) : (
              <div className="space-y-3">
                {vaultDomains.map((item) => {
                  const isSelected = selectedVaultIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-all ${
                        isSelected
                          ? 'border-cyan-400 bg-cyan-50/20 dark:border-cyan-900 dark:bg-cyan-950/20'
                          : 'border-slate-200 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="h-4 w-4 rounded-sm border-slate-300 text-cyan-600 focus:ring-cyan-500"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-50">
                              {item.domain}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                item.status === 'Owned'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          {item.notes && (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {item.notes}
                            </p>
                          )}
                          <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
                            {item.registrar && <span>Registrar: {item.registrar}</span>}
                            {item.targetPriceUsd && <span>· Target: ${item.targetPriceUsd}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectDomainForSearch(item.domain)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <Search className="h-3 w-3" />
                          <span>Search</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveDomain(item.id)}
                          className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Boardy Brief Generator & Handoff (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Bot className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                Boardy Warm Intro & Brief Builder
              </h2>
            </div>

            {/* Mode Toggle: Sell vs Buy */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Boardy Interaction Goal
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setBoardyMode('sell')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    boardyMode === 'sell'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Sell My Domain
                </button>
                <button
                  type="button"
                  onClick={() => setBoardyMode('buy')}
                  className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                    boardyMode === 'buy'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  Buy / Acquire
                </button>
              </div>
            </div>

            {/* Brief Context / Goals */}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Context & Counterparty Profile
              </label>
              <textarea
                rows={3}
                value={briefContext}
                onChange={(e) => setBriefContext(e.target.value)}
                placeholder="Describe target buyers, industry vertical, or warm introduction goals..."
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* Generate Button */}
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={generatingBrief}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-xs font-bold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50 dark:bg-cyan-600 dark:hover:bg-cyan-500"
            >
              {generatingBrief ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Synthesizing Boardy Brief...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate AI Brief ({selectedVaultIds.size} domains)</span>
                </>
              )}
            </button>

            {/* Generated Brief Display */}
            {generatedBrief && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-950 p-4 text-white dark:border-slate-700">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <span className="font-mono text-xs font-bold text-cyan-400">Boardy Ready Brief</span>
                  <button
                    type="button"
                    onClick={handleCopyBrief}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Brief
                  </button>
                </div>
                <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-200">
                  {generatedBrief}
                </pre>
              </div>
            )}

            {/* Boardy Connection Links */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
                Connect & Launch via Boardy
              </span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Boardy handles warm introductions and conversations. TLDCheap provides the domain research, RDAP checks, and executive brief.
              </p>

              <div className="grid grid-cols-1 gap-2 pt-1">
                <a
                  href="https://www.boardy.ai/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:bg-cyan-500/20 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <ExternalLink className="h-4 w-4" />
                    Open Boardy Platform
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </a>

                <a
                  href="https://boardy.ai/agents"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-purple-500" />
                    AI Agent Brief Guide
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
