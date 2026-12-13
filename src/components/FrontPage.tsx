import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink, Search, WifiOff, X } from 'lucide-react';
import { Article, CategoryId } from '../types/news';
import { CATEGORIES, OFFICIAL_LINKS } from '../data/articles';
import { ReaderProfile, WorkspaceView } from '../types/features';
import { EditorialImage } from './EditorialImage';

interface FrontPageProps {
  articles: Article[];
  activeCategory: CategoryId;
  onSelectCategory: (category: CategoryId) => void;
  searchOpen: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onClearSearch: () => void;
  savedIds: string[];
  onToggleSave: (id: string) => void;
  onOpenArticle: (id: string) => void;
  isLoading: boolean;
  isLiveConnected: boolean;
  loadError: string | null;
  onRetryFetch: () => void;
  onSelectWorkspace: (view: WorkspaceView) => void;
  readerProfile: ReaderProfile;
  adaptedMap: Record<string, { adaptedTitle: string; whyItMatters: string }>;
  offlineMode: boolean;
}

const ARABIC_NUMERALS = ['٠١', '٠٢', '٠٣', '٠٤', '٠٥'];

function formatArabicViews(num: number): string {
  return num.toLocaleString('ar-EG');
}

function isSafeAlhqyqUrl(url?: string): boolean {
  return Boolean(url && url.startsWith('https://alhqyq.com/'));
}

export function FrontPage({
  articles,
  activeCategory,
  onSelectCategory,
  searchOpen,
  searchQuery,
  onSearchChange,
  onClearSearch,
  savedIds,
  onToggleSave,
  onOpenArticle,
  isLoading,
  isLiveConnected,
  loadError,
  onRetryFetch,
  onSelectWorkspace,
  readerProfile,
  adaptedMap,
  offlineMode,
}: FrontPageProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isFilteredView = activeCategory !== 'all' || normalizedQuery.length > 0;

  const getDisplayTitle = (article: Article) =>
    readerProfile.adaptiveActive && adaptedMap[article.id]
      ? adaptedMap[article.id].adaptedTitle
      : article.title;

  const leadArticle = articles[0];

  const remainingAfterLead = articles.filter((a) => a.id !== leadArticle?.id);
  const latestWire = remainingAfterLead.slice(0, 5);

  const wireIds = new Set([leadArticle?.id, ...latestWire.map((a) => a.id)]);
  const featureArticles = articles
    .filter((a) => !wireIds.has(a.id) && Boolean(a.image))
    .slice(0, 3);

  const usedIds = new Set([...wireIds, ...featureArticles.map((a) => a.id)]);
  const investigationArticle =
    articles.find((a) => a.isInvestigation && !usedIds.has(a.id)) ??
    articles.find((a) => a.category === 'reports' && Boolean(a.image) && !usedIds.has(a.id)) ??
    articles.find((a) => Boolean(a.image) && !usedIds.has(a.id));

  if (investigationArticle) usedIds.add(investigationArticle.id);

  const sportSpotlight =
    articles.find((a) => a.category === 'sports' && Boolean(a.image) && !usedIds.has(a.id)) ??
    articles.find((a) => a.category === 'sports');

  const opinionArticles = articles
    .filter((a) => a.category === 'opinion')
    .slice(0, 3);

  const departmentBriefs = articles
    .filter(
      (a) =>
        !usedIds.has(a.id) &&
        a.id !== sportSpotlight?.id &&
        a.category !== 'opinion'
    )
    .slice(0, 5);

  const mostRead = [...articles]
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5);

  const filteredArticles = articles.filter((article) => {
    const matchesCategory =
      activeCategory === 'all' || article.category === activeCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (
      article.title.toLowerCase().includes(normalizedQuery) ||
      article.subtitle.toLowerCase().includes(normalizedQuery) ||
      article.author.name.toLowerCase().includes(normalizedQuery) ||
      article.categoryLabel.toLowerCase().includes(normalizedQuery) ||
      article.body.some((p) => p.toLowerCase().includes(normalizedQuery))
    );
  });

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === activeCategory);
  const activeCategoryLabel = activeCategoryMeta?.label ?? 'الكل';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Offline or Active Personalization Notice */}
      {(offlineMode || readerProfile.enabled || readerProfile.adaptiveActive) && (
        <div className="mb-6 px-4 py-3 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-700 dark:text-neutral-300">
          <div className="flex flex-wrap items-center gap-3">
            {offlineMode && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#991B1B] dark:text-red-400">
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>الوضع غير المتصل مفعّل</span>
              </span>
            )}
            {readerProfile.enabled && (
              <span>طبعة «أخبرني الحقيقة» مخصصة وفق أقسامك ومدنك المفضلة</span>
            )}
            {readerProfile.adaptiveActive && Object.keys(adaptedMap).length > 0 && (
              <span>· العناوين المتكيفة مفعّلة ({readerProfile.adaptiveLens.split('(')[0].trim()})</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onSelectWorkspace('reader')}
            className="font-semibold text-[#991B1B] dark:text-red-400 hover:underline whitespace-nowrap shrink-0"
          >
            إدارة التخصيص
          </button>
        </div>
      )}

      {/* Optional non-blocking notice if live fetch fell back */}
      {loadError && !isLiveConnected && !offlineMode && (
        <div
          role="status"
          className="mb-6 px-4 py-3 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-700 dark:text-neutral-300"
        >
          <span>تعذّر جلب آخر تحديث من alhqyq.com مؤقتاً — يتم عرض النسخة المحفوظة حالياً.</span>
          <button
            type="button"
            onClick={onRetryFetch}
            className="font-semibold text-[#991B1B] dark:text-red-400 hover:underline"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* 3 Smart Divisions Entry Strip (15 Features Overview) */}
      <section
        aria-label="منظومة المزايا الذكية لصحيفة الحقيقة"
        className="mb-8 grid grid-cols-1 md:grid-cols-3 border border-neutral-200 dark:border-neutral-800 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-neutral-200 dark:divide-neutral-800 bg-[#F7F7F6] dark:bg-[#141416]"
      >
        {[
          {
            view: 'editorial' as WorkspaceView,
            num: '٠١',
            title: 'الذكاء التحريري',
            items: 'المراسل الشبح · المحرر الذاتي · الذكاء البصري · كاشف الحقيقة · رفيق المؤتمرات',
          },
          {
            view: 'strategy' as WorkspaceView,
            num: '٠٢',
            title: 'الاستراتيجية والاستباق',
            items: 'الغرفة التنبؤية · مقياس الأثر · لوحة الكاتب · صندوق الأفكار · الأرشيف الحي',
          },
          {
            view: 'reader' as WorkspaceView,
            num: '٠٣',
            title: 'تجربة القارئ',
            items: 'العنوان المتكيف · الموجز الصوتي · أخبرني الحقيقة · روبوت المصادر · الوضع غير المتصل',
          },
        ].map((div) => (
          <button
            key={div.view}
            type="button"
            onClick={() => onSelectWorkspace(div.view)}
            className="group text-right p-4 sm:p-5 hover:bg-white dark:hover:bg-[#1B1B1E] transition-colors"
          >
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="font-editorial text-lg font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors">
                <span className="text-[#991B1B] dark:text-red-400 ml-1.5 tabular-nums">
                  {div.num}.
                </span>
                {div.title}
              </span>
              <ArrowLeft
                className="w-4 h-4 text-neutral-400 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-transform group-hover:-translate-x-0.5 shrink-0"
                aria-hidden="true"
              />
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {div.items}
            </p>
          </button>
        ))}
      </section>

      {/* Expandable Live Search Bar */}
      {searchOpen && (
        <section
          aria-label="البحث في أخبار صحيفة الحقيقة"
          className="mb-8 pb-6 border-b border-neutral-200 dark:border-neutral-800"
        >
          <div className="max-w-2xl">
            <label
              htmlFor="archive-search-input"
              className="block text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2"
            >
              ابحث في أخبار وتقارير ومقالات صحيفة الحقيقة الإلكترونية
            </label>
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-neutral-400 absolute right-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="archive-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="اكتب كلمة مفتاحية، مدينة، أو عنوان خبر..."
                className="w-full pr-10 pl-10 py-3 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  aria-label="مسح البحث"
                  className="absolute left-2.5 p-1.5 text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Section Filter Ribbon */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-neutral-950 dark:border-neutral-200">
        <div
          role="tablist"
          aria-label="أقسام صحيفة الحقيقة"
          className="flex items-center gap-1 overflow-x-auto pb-1 -mb-1 max-w-full"
        >
          {CATEGORIES.map((cat) => {
            const selected = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => onSelectCategory(cat.id)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                  selected
                    ? 'bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums whitespace-nowrap shrink-0">
          {isLoading
            ? 'جارٍ تحديث الأخبار من alhqyq.com...'
            : isFilteredView
              ? `${filteredArticles.length} خبر في قسم ${activeCategoryLabel}`
              : isLiveConnected
                ? `${articles.length} خبراً محدثاً مباشرة من alhqyq.com`
                : 'الطبعة الرقمية · صحيفة الحقيقة الإلكترونية'}
        </div>
      </div>

      {/* Loading Skeleton State (only when no articles yet) */}
      {isLoading && articles.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse" aria-busy="true">
          <div className="lg:col-span-8 space-y-4">
            <div className="aspect-[16/9] bg-neutral-200 dark:bg-neutral-800" />
            <div className="h-8 bg-neutral-200 dark:bg-neutral-800 w-4/5" />
            <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-3/5" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="space-y-2 pb-4 border-b border-neutral-200 dark:border-neutral-800">
                <div className="h-3 bg-neutral-200 dark:bg-neutral-800 w-1/3" />
                <div className="h-5 bg-neutral-200 dark:bg-neutral-800 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : isFilteredView ? (
        /* Filtered / Search View */
        <section aria-label={`مواد قسم ${activeCategoryLabel}`}>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-editorial text-3xl sm:text-4xl font-bold text-neutral-950 dark:text-white">
                {normalizedQuery
                  ? `نتائج البحث عن «${searchQuery.trim()}»`
                  : activeCategoryLabel}
              </h1>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
                {normalizedQuery
                  ? `عُثر على ${filteredArticles.length} مادة صحافية مطابقة.`
                  : 'أحدث الأخبار والتقارير الواردة مباشرة من صحيفة الحقيقة الإلكترونية.'}
              </p>
            </div>
            {activeCategoryMeta?.sourceSectionId && (
              <a
                href={`${OFFICIAL_LINKS.website}/news/l/${activeCategoryMeta.sourceSectionId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991B1B] dark:text-red-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>تصفح القسم على alhqyq.com</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {filteredArticles.length === 0 ? (
            <div className="py-20 text-center border-y border-neutral-200 dark:border-neutral-800">
              <p className="font-editorial text-2xl text-neutral-900 dark:text-neutral-100">
                لم نعثر على مواد تطابق بحثك حالياً
              </p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
                جرّب استخدام كلمات أقل تحديداً أو تصفح جميع أقسام الصحيفة.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClearSearch();
                  onSelectCategory('all');
                }}
                className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors"
              >
                العودة إلى الصفحة الرئيسية
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
              {filteredArticles.map((article) => {
                const isSaved = savedIds.includes(article.id);
                return (
                  <article
                    key={article.id}
                    className="group flex flex-col justify-between pb-8 border-b border-neutral-200 dark:border-neutral-800"
                  >
                    <div>
                      {article.image && (
                        <button
                          type="button"
                          onClick={() => onOpenArticle(article.id)}
                          className="block w-full mb-4 text-right"
                        >
                          <EditorialImage
                            src={article.image}
                            alt={article.title}
                            aspectClass="aspect-[4/3]"
                          />
                        </button>
                      )}
                      <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2 tabular-nums">
                        <span className="font-semibold text-[#991B1B] dark:text-red-400">
                          {article.categoryLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{article.timestampShort}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenArticle(article.id)}
                        className="text-right block w-full"
                      >
                        <h2 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-neutral-50 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                          {getDisplayTitle(article)}
                        </h2>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed line-clamp-3">
                          {article.subtitle}
                        </p>
                      </button>
                    </div>

                    <div className="mt-5 pt-3 border-t border-neutral-100 dark:border-neutral-800/80 flex items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                      <div className="flex items-center gap-2 truncate tabular-nums">
                        <span className="text-neutral-800 dark:text-neutral-300 font-medium">
                          {article.author.name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{article.readTimeMinutes} دقائق</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleSave(article.id)}
                        aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ المقال'}
                        className="p-2 text-neutral-500 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors shrink-0"
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                        ) : (
                          <Bookmark className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : leadArticle ? (
        /* Full Broadsheet Front Page (3-Tier Salience) */
        <div className="space-y-14">
          {/* TIER 1: Lead Story + Latest Wire */}
          <section aria-label="الخبر الرئيسي وآخر الأخبار">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Dominant Lead Story (8 cols) */}
              <article className="lg:col-span-8 group flex flex-col">
                <button
                  type="button"
                  onClick={() => onOpenArticle(leadArticle.id)}
                  className="text-right block w-full"
                >
                  <EditorialImage
                    src={leadArticle.image}
                    alt={leadArticle.title}
                    aspectClass="aspect-[16/9]"
                    priority
                  />
                </button>
                {leadArticle.imageCaption && (
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2.5 leading-relaxed">
                    {leadArticle.imageCaption}
                  </p>
                )}

                <div className="mt-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2.5 tabular-nums">
                      <span className="font-semibold text-[#991B1B] dark:text-red-400">
                        {leadArticle.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{leadArticle.timestampShort}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenArticle(leadArticle.id)}
                      className="text-right block w-full"
                    >
                      <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.7rem] font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-[1.24]">
                        {getDisplayTitle(leadArticle)}
                      </h1>
                      <p className="text-base sm:text-[1.0625rem] text-neutral-600 dark:text-neutral-300 mt-3.5 leading-relaxed max-w-3xl">
                        {leadArticle.subtitle}
                      </p>
                    </button>
                  </div>

                  <div className="mt-6 pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                      <span className="font-semibold text-neutral-950 dark:text-neutral-100">
                        {leadArticle.author.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{leadArticle.readTimeMinutes} دقائق قراءة</span>
                      {isSafeAlhqyqUrl(leadArticle.sourceUrl) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <a
                            href={leadArticle.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 hover:text-[#991B1B] dark:hover:text-red-400"
                          >
                            <span>المصدر</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onToggleSave(leadArticle.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors min-h-[36px]"
                      >
                        {savedIds.includes(leadArticle.id) ? (
                          <>
                            <BookmarkCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                            <span>محفوظ</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="w-4 h-4" aria-hidden="true" />
                            <span>حفظ</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenArticle(leadArticle.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white hover:text-[#991B1B] dark:hover:text-red-400 transition-colors min-h-[36px]"
                      >
                        <span>قراءة الخبر كاملاً</span>
                        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>

              {/* Latest Wire Sidebar (4 cols) */}
              <aside
                aria-label="آخر الأخبار"
                className="lg:col-span-4 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-neutral-950 dark:border-neutral-200 mb-1">
                    <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                      آخر الأخبار
                    </h2>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      مباشر · الحقيقة
                    </span>
                  </div>

                  <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {latestWire.map((item) => (
                      <li key={item.id} className="py-4 first:pt-3">
                        <button
                          type="button"
                          onClick={() => onOpenArticle(item.id)}
                          className="text-right block w-full group"
                        >
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5 tabular-nums">
                            <span className="font-semibold text-[#991B1B] dark:text-red-400">
                              {item.categoryLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.timestampShort}</span>
                          </div>
                          <h3 className="font-editorial text-lg font-bold text-neutral-950 dark:text-neutral-100 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                            {getDisplayTitle(item)}
                          </h3>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 line-clamp-2 leading-relaxed">
                            {item.subtitle}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 mt-2">
                  <button
                    type="button"
                    onClick={() => onSelectCategory('local')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                  >
                    <span>تصفح جميع الأخبار المحلية</span>
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </aside>
            </div>
          </section>

          {/* TIER 2: Secondary Features (3-Column Broadsheet Row) */}
          {featureArticles.length > 0 && (
            <section
              aria-label="ملفات وتقارير خاصة"
              className="pt-10 border-t border-neutral-200 dark:border-neutral-800"
            >
              <div className="flex items-baseline justify-between gap-4 mb-7">
                <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
                  مختارات الحقيقة
                </h2>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  تقارير · اقتصاد · ثقافة · تقنية
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {featureArticles.map((article) => {
                  const isSaved = savedIds.includes(article.id);
                  return (
                    <article
                      key={article.id}
                      className="group flex flex-col justify-between"
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(article.id)}
                          className="block w-full mb-4"
                        >
                          <EditorialImage
                            src={article.image}
                            alt={article.title}
                            aspectClass="aspect-[4/3]"
                          />
                        </button>

                        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-2 tabular-nums">
                          <span className="font-semibold text-[#991B1B] dark:text-red-400">
                            {article.categoryLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{article.timestampShort}</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenArticle(article.id)}
                          className="text-right block w-full"
                        >
                          <h3 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-neutral-50 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                            {getDisplayTitle(article)}
                          </h3>
                          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed line-clamp-3">
                            {article.subtitle}
                          </p>
                        </button>
                      </div>

                      <div className="mt-5 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-medium text-neutral-800 dark:text-neutral-300">
                            {article.author.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{article.readTimeMinutes} دقائق</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleSave(article.id)}
                          aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ المقال'}
                          className="p-1.5 text-neutral-500 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                          ) : (
                            <Bookmark className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* SPOTLIGHT REPORT BANNER */}
          {investigationArticle && (
            <section aria-label="تقرير مميز" className="pt-4">
              <div
                onClick={() => onOpenArticle(investigationArticle.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenArticle(investigationArticle.id);
                  }
                }}
                className="group relative overflow-hidden bg-neutral-950 cursor-pointer"
              >
                <div className="aspect-[16/10] sm:aspect-[16/7] w-full">
                  <img
                    src={investigationArticle.image}
                    alt={investigationArticle.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-85 transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  />
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/15" />

                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 lg:p-12 max-w-4xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-200 mb-3 tabular-nums">
                    <span className="font-bold text-red-400">
                      {investigationArticle.categoryLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{investigationArticle.timestampShort}</span>
                  </div>
                  <h2 className="font-editorial text-2xl sm:text-4xl lg:text-[2.5rem] font-bold text-white leading-[1.24] group-hover:text-neutral-200 transition-colors">
                    {getDisplayTitle(investigationArticle)}
                  </h2>
                  <p className="hidden sm:block text-sm sm:text-base text-neutral-200/90 mt-3 max-w-2xl leading-relaxed line-clamp-2">
                    {investigationArticle.subtitle}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-white">
                    <span>اقرأ التفاصيل كاملة</span>
                    <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* TIER 3: Sports Spotlight + Department Briefs */}
          <section
            aria-label="الرياضة ومتابعات الأقسام"
            className="pt-10 border-t border-neutral-200 dark:border-neutral-800"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              {sportSpotlight && (
                <article className="lg:col-span-5 group flex flex-col justify-between">
                  <div>
                    <div className="flex items-baseline justify-between pb-3 border-b border-neutral-950 dark:border-neutral-200 mb-5">
                      <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                        الرياضة
                      </h2>
                      <button
                        type="button"
                        onClick={() => onSelectCategory('sports')}
                        className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400"
                      >
                        المزيد
                      </button>
                    </div>

                    {sportSpotlight.image && (
                      <button
                        type="button"
                        onClick={() => onOpenArticle(sportSpotlight.id)}
                        className="block w-full mb-4"
                      >
                        <EditorialImage
                          src={sportSpotlight.image}
                          alt={sportSpotlight.title}
                          aspectClass="aspect-[4/3]"
                        />
                      </button>
                    )}

                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-2 tabular-nums">
                      {sportSpotlight.timestampShort}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenArticle(sportSpotlight.id)}
                      className="text-right block w-full"
                    >
                      <h3 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                        {getDisplayTitle(sportSpotlight)}
                      </h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2.5 leading-relaxed line-clamp-3">
                        {sportSpotlight.subtitle}
                      </p>
                    </button>
                  </div>

                  <div className="mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                    {sportSpotlight.author.name} · {sportSpotlight.readTimeMinutes} دقائق قراءة
                  </div>
                </article>
              )}

              <div
                className={`${
                  sportSpotlight
                    ? 'lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-10'
                    : 'lg:col-span-12'
                }`}
              >
                <div className="flex items-baseline justify-between pb-3 border-b border-neutral-950 dark:border-neutral-200 mb-2">
                  <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                    متابعات الأقسام
                  </h2>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    محليات · أوامر ملكية · اقتصاد · ثقافة
                  </span>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {departmentBriefs.map((brief) => {
                    const isSaved = savedIds.includes(brief.id);
                    return (
                      <article
                        key={brief.id}
                        className="py-5 flex items-start justify-between gap-4 group"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenArticle(brief.id)}
                          className="text-right flex-1"
                        >
                          <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5 tabular-nums">
                            <span className="font-semibold text-[#991B1B] dark:text-red-400">
                              {brief.categoryLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{brief.timestampShort}</span>
                          </div>
                          <h3 className="font-editorial text-xl sm:text-2xl font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                            {getDisplayTitle(brief)}
                          </h3>
                          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed line-clamp-2">
                            {brief.subtitle}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSave(brief.id)}
                          aria-label={isSaved ? 'إزالة من المحفوظات' : 'حفظ المقال'}
                          className="p-2 text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors shrink-0"
                        >
                          {isSaved ? (
                            <BookmarkCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                          ) : (
                            <Bookmark className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* OPINION COLUMNS + MOST READ */}
          <section
            aria-label="مقالات الحقيقة والأكثر متابعة"
            className="pt-10 border-t-2 border-neutral-950 dark:border-neutral-200"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              {/* Opinion Columns (8 cols) */}
              <div className="lg:col-span-8">
                <div className="flex items-baseline justify-between mb-6">
                  <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
                    مقالات الحقيقة
                  </h2>
                  <button
                    type="button"
                    onClick={() => onSelectCategory('opinion')}
                    className="text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400"
                  >
                    كل المقالات
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {opinionArticles.map((op) => (
                    <article
                      key={op.id}
                      className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between group"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-1">
                          {op.categoryLabel}
                        </div>
                        <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-3 tabular-nums">
                          {op.timestampShort}
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenArticle(op.id)}
                          className="text-right block w-full"
                        >
                          <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                            {getDisplayTitle(op)}
                          </h3>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed line-clamp-3">
                            {op.subtitle}
                          </p>
                        </button>
                      </div>

                      <div className="mt-5 pt-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="truncate">{op.author.name}</span>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(op.id)}
                          className="font-medium text-neutral-900 dark:text-neutral-200 hover:text-[#991B1B] dark:hover:text-red-400 shrink-0"
                        >
                          اقرأ المقال
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>

              {/* Most Read / Featured Ranked List (4 cols) */}
              <aside
                aria-label="أبرز العناوين"
                className="lg:col-span-4 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8"
              >
                <div className="flex items-baseline justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800 mb-1">
                  <h2 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
                    أبرز العناوين
                  </h2>
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    اليوم
                  </span>
                </div>

                <ol className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {mostRead.map((item, idx) => (
                    <li key={item.id} className="py-4">
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item.id)}
                        className="flex items-start gap-4 text-right w-full group"
                      >
                        <span className="font-editorial text-2xl font-bold text-neutral-300 dark:text-neutral-700 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors tabular-nums leading-none pt-1 shrink-0">
                          {ARABIC_NUMERALS[idx] ?? `${idx + 1}`}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-editorial text-lg font-bold text-neutral-950 dark:text-neutral-100 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                            {item.title}
                          </h3>
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5 tabular-nums">
                            {item.categoryLabel}
                            {item.viewsLabel
                              ? ` · ${item.viewsLabel} قراءة`
                              : item.views > 0
                                ? ` · ${formatArabicViews(item.views)} قراءة`
                                : ` · ${item.timestampShort}`}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
