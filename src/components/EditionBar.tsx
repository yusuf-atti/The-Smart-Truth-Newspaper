import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Mail,
  Moon,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { EDITION_INFO, OFFICIAL_LINKS } from '../data/articles';
import { BreakingItem } from '../types/news';

interface EditionBarProps {
  breakingItems: BreakingItem[];
  breakingIndex: number;
  onPrevBreaking: () => void;
  onNextBreaking: () => void;
  onOpenArticle: (articleId: string) => void;
  savedCount: number;
  onOpenSaved: () => void;
  searchOpen: boolean;
  onToggleSearch: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenSubscribe: () => void;
}

export function EditionBar({
  breakingItems,
  breakingIndex,
  onPrevBreaking,
  onNextBreaking,
  onOpenArticle,
  savedCount,
  onOpenSaved,
  searchOpen,
  onToggleSearch,
  isDark,
  onToggleTheme,
  isRefreshing,
  onRefresh,
  onOpenSubscribe,
}: EditionBarProps) {
  const currentBreaking =
    breakingItems.length > 0
      ? breakingItems[breakingIndex % breakingItems.length]
      : null;

  return (
    <div className="border-b border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416]">
      {/* Operational Broadsheet Metadata & Reader Utility Controls */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200/80 dark:border-neutral-800/80">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
          <span className="font-medium text-neutral-900 dark:text-neutral-200">
            {EDITION_INFO.gregorianDate}
          </span>
          <span aria-hidden="true">·</span>
          <span>{EDITION_INFO.hijriDate}</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <a
            href={OFFICIAL_LINKS.website}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline text-[#991B1B] dark:text-red-400 hover:underline font-medium"
            dir="ltr"
          >
            alhqyq.com
          </a>
          <span aria-hidden="true" className="hidden lg:inline">·</span>
          <span className="hidden lg:inline">{OFFICIAL_LINKS.slogan}</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="تحديث الأخبار من موقع الحقيقة"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[36px] disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">تحديث</span>
          </button>

          <button
            type="button"
            onClick={onToggleSearch}
            aria-expanded={searchOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
              searchOpen
                ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-950'
                : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800'
            }`}
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>بحث</span>
          </button>

          <button
            type="button"
            onClick={onOpenSaved}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[36px] tabular-nums"
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>المحفوظات{savedCount > 0 ? ` (${savedCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSubscribe}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>النشرة</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">نهاري</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">ليلي</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Breaking News Wire Strip */}
      {currentBreaking && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-4 bg-white dark:bg-[#0E0E0F]">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="text-xs font-bold text-[#991B1B] dark:text-red-400 whitespace-nowrap shrink-0 tracking-wide">
              عاجل الحقيقة
            </span>
            <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700 shrink-0">
              /
            </span>
            <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap shrink-0 hidden sm:inline">
              {currentBreaking.time}
            </span>
            <button
              type="button"
              onClick={() => onOpenArticle(currentBreaking.articleId)}
              className="text-xs sm:text-sm font-medium text-neutral-900 dark:text-neutral-100 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors truncate text-right"
            >
              {currentBreaking.text}
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onPrevBreaking}
              aria-label="الخبر العاجل السابق"
              className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-sm transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onNextBreaking}
              aria-label="الخبر العاجل التالي"
              className="p-1.5 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-sm transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
