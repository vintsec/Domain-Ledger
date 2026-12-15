import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import {
  MobileProductsList,
  ProductsMegaMenu,
  type AppRoutePath,
  type ProductRoutePath,
} from './domain-intelligence/ProductsMegaMenu';

interface TopBarProps {
  currentPath: AppRoutePath;
  watchlistCount: number;
  onNavigate: (path: AppRoutePath) => void;
  onOpenTrackAction: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentPath,
  watchlistCount,
  onNavigate,
  onOpenTrackAction,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [mobileMenuOpen]);

  const handleMobileNavigate = (path: ProductRoutePath) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95"
    >
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            e.preventDefault();
            setMobileMenuOpen(false);
            onNavigate('/');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-50"
        >
          <span className="font-bold">TLD</span><span className="font-normal">Cheap</span>
        </a>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
          <ProductsMegaMenu
            currentPath={currentPath}
            watchlistCount={watchlistCount}
            onNavigate={(path) => onNavigate(path)}
          />
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenTrackAction();
            }}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Track Domain
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close products menu' : 'Open products menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 md:hidden dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer — Consolidated Products List */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-slate-950"
        >
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Products
            </span>
            {currentPath !== '/' && (
              <a
                href="/"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  onNavigate('/');
                }}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                Home
              </a>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/70">
            <MobileProductsList
              currentPath={currentPath}
              watchlistCount={watchlistCount}
              onNavigate={handleMobileNavigate}
            />
          </div>
        </div>
      )}
    </header>
  );
};
