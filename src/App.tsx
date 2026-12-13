import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ARTICLES as FALLBACK_ARTICLES,
  BREAKING_NEWS as FALLBACK_BREAKING,
} from './data/articles';
import { Article, BreakingItem, CategoryId, FontScale, ReaderComment } from './types/news';
import { AudienceIdea, ReaderProfile, WorkspaceView } from './types/features';
import { TopBar } from './components/TopBar';
import { EditionBar } from './components/EditionBar';
import { FrontPage } from './components/FrontPage';
import { ArticleReader } from './components/ArticleReader';
import { EditorialSuite } from './components/EditorialSuite';
import { StrategySuite } from './components/StrategySuite';
import { ReaderSuite } from './components/ReaderSuite';
import { Footer } from './components/Footer';
import { AboutModal, SavedDrawer, SubscribeModal } from './components/Overlays';

const STORAGE_KEYS = {
  saved: 'alhaqiqa_saved_articles_v2',
  savedCache: 'alhaqiqa_saved_cache_v2',
  theme: 'alhaqiqa_theme_v1',
  fontScale: 'alhaqiqa_font_scale_v1',
  comments: 'alhaqiqa_comments_v2',
  profile: 'alhaqiqa_reader_profile_v1',
  adapted: 'alhaqiqa_adapted_headlines_v1',
  ideas: 'alhaqiqa_audience_ideas_v1',
  offlinePack: 'alhaqiqa_offline_pack_v1',
  offlineMeta: 'alhaqiqa_offline_meta_v1',
};

const DEFAULT_PROFILE: ReaderProfile = {
  enabled: false,
  preferredCategories: [],
  preferredCities: [],
  readingDepth: 'balanced',
  adaptiveLens: 'محلي وخدمي (ما يهم المواطن وحياته اليومية)',
  adaptiveActive: false,
};

const SEED_IDEAS: AudienceIdea[] = [
  {
    id: 'idea-seed-1',
    authorName: 'سلطان العسيري',
    city: 'جازان',
    title: 'توثيق تجارب روّاد الأعمال الشباب في القطاع السياحي والزراعي بجازان',
    details:
      'سلسلة تقارير ميدانية تسلط الضوء على المبادرات الشبابية في زراعة البن الخولاني والسياحة البيئية في جزر فرسان والمرتفعات الجبلية.',
    createdAt: 'اليوم',
    votes: 14,
    aiTriage: {
      recommendedSection: 'تقارير الحقيقة',
      editorialAngle: 'قصص نجاح اقتصادية وميدانية توثق أثر التحول السياحي والزراعي على فرص العمل المحلية.',
      priorityLabel: 'أولوية مرتفعة',
      interviewQuestions: [
        'ما أبرز التحديات التي واجهت المشروع في سنته الأولى؟',
        'كيف أسهمت البنية التحتية الجديدة في وصول المنتج للأسواق الوطنية؟',
      ],
    },
  },
  {
    id: 'idea-seed-2',
    authorName: 'نورة السبيعي',
    city: 'الرياض',
    title: 'دليل تفاعلي للمبادرات البلدية وتطبيقات البلاغات في موسم الأمطار',
    details:
      'ملف خدمي مبسط يشرح للمواطنين والمقيمين آليات الإبلاغ الفوري وتوزيع فرق الطوارئ الميدانية في الأحياء.',
    createdAt: 'أمس',
    votes: 9,
    aiTriage: {
      recommendedSection: 'أخبار محلية',
      editorialAngle: 'تغطية خدمية استباقية ترفع الوعي بالسلامة المرورية والخدمات البلدية الرقمية.',
      priorityLabel: 'أولوية عاجلة',
      interviewQuestions: [
        'ما متوسط زمن استجابة الفرق الميدانية للبلاغات الحرجة؟',
        'كيف تتكامل بيانات الطقس مع توزيع المعدات والآليات؟',
      ],
    },
  },
];

interface ApiArticleSummary {
  id: string;
  numericId: number;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  authorName: string;
  publishedAt: string;
  timestampShort: string;
  image?: string;
  sourceUrl: string;
  readTimeMinutes: number;
  viewsLabel?: string;
  body?: string[];
}

function readLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapApiSummaryToArticle(item: ApiArticleSummary, index: number): Article {
  return {
    id: item.id,
    numericId: item.numericId,
    category: item.category,
    categoryLabel: item.categoryLabel,
    kicker: item.kicker,
    title: item.title,
    subtitle: item.subtitle,
    author: {
      name: item.authorName || 'محرر صحيفة الحقيقة',
      role: item.categoryLabel,
      city: 'صحيفة الحقيقة الإلكترونية',
      bio: 'مادة منشورة عبر صحيفة الحقيقة الإلكترونية (alhqyq.com) — حيث تكون الحقيقة نكون.',
    },
    publishedAt: item.publishedAt,
    timestampShort: item.timestampShort,
    readTimeMinutes: item.readTimeMinutes || 3,
    views: item.numericId || 0,
    viewsLabel: item.viewsLabel,
    image: item.image,
    imageCaption: item.title,
    imageCredit: 'صحيفة الحقيقة الإلكترونية · alhqyq.com',
    sourceUrl: item.sourceUrl,
    isLive: true,
    isLead: index === 0,
    keyPoints: [],
    body: item.body && item.body.length > 0 ? item.body : [item.subtitle],
  };
}

export default function App() {
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('frontpage');
  const [articles, setArticles] = useState<Article[]>(() =>
    readLocalStorage<Article[]>(STORAGE_KEYS.offlinePack, [])
  );
  const [isLoadingFeed, setIsLoadingFeed] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isLiveConnected, setIsLiveConnected] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeCategory, setActiveCategory] = useState<CategoryId>('all');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [articleDetails, setArticleDetails] = useState<Record<string, Article>>({});
  const [isLoadingArticle, setIsLoadingArticle] = useState<boolean>(false);

  const [breakingIndex, setBreakingIndex] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  // Offline Mode state (Feature 15)
  const [isBrowserOnline, setIsBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [isSyncingOffline, setIsSyncingOffline] = useState<boolean>(false);
  const [offlineLastSynced, setOfflineLastSynced] = useState<string | null>(() =>
    readLocalStorage<string | null>(STORAGE_KEYS.offlineMeta, null)
  );

  // Reader Personalization & Adaptive Headlines (Features 11 & 13)
  const [readerProfile, setReaderProfile] = useState<ReaderProfile>(() =>
    readLocalStorage<ReaderProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );
  const [adaptedMap, setAdaptedMap] = useState<
    Record<string, { adaptedTitle: string; whyItMatters: string }>
  >(() =>
    readLocalStorage<Record<string, { adaptedTitle: string; whyItMatters: string }>>(
      STORAGE_KEYS.adapted,
      {}
    )
  );

  // Smart Audience Ideas (Feature 9)
  const [ideas, setIdeas] = useState<AudienceIdea[]>(() =>
    readLocalStorage<AudienceIdea[]>(STORAGE_KEYS.ideas, SEED_IDEAS)
  );

  const [savedIds, setSavedIds] = useState<string[]>(() =>
    readLocalStorage<string[]>(STORAGE_KEYS.saved, [])
  );
  const [savedSnapshots, setSavedSnapshots] = useState<Record<string, Article>>(() =>
    readLocalStorage<Record<string, Article>>(STORAGE_KEYS.savedCache, {})
  );
  const [isDark, setIsDark] = useState<boolean>(() =>
    readLocalStorage<boolean>(STORAGE_KEYS.theme, false)
  );
  const [fontScale, setFontScale] = useState<FontScale>(() =>
    readLocalStorage<FontScale>(STORAGE_KEYS.fontScale, 'md')
  );
  const [comments, setComments] = useState<ReaderComment[]>(() =>
    readLocalStorage<ReaderComment[]>(STORAGE_KEYS.comments, [])
  );

  // Browser online/offline event listeners
  useEffect(() => {
    const onOnline = () => setIsBrowserOnline(true);
    const onOffline = () => {
      setIsBrowserOnline(false);
      setOfflineMode(true);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const fetchFeed = useCallback(
    async (category: CategoryId, refresh = false) => {
      if (offlineMode || !navigator.onLine) {
        setIsLoadingFeed(false);
        setIsRefreshing(false);
        setArticles((prev) => (prev.length > 0 ? prev : FALLBACK_ARTICLES));
        return;
      }

      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoadingFeed(true);
      }
      setLoadError(null);

      try {
        const params = new URLSearchParams({ category });
        if (refresh) params.set('refresh', '1');

        const res = await fetch(`/api/news?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = (await res.json()) as {
          articles?: ApiArticleSummary[];
        };
        const liveList = (payload.articles ?? []).map((item, idx) =>
          mapApiSummaryToArticle(item, idx)
        );

        if (liveList.length > 0) {
          setArticles((prev) => {
            let nextList: Article[];
            if (category === 'all') {
              nextList = liveList;
            } else {
              const byId = new Map<string, Article>();
              for (const item of liveList) byId.set(item.id, item);
              for (const item of prev) {
                if (!byId.has(item.id)) byId.set(item.id, item);
              }
              nextList = Array.from(byId.values()).sort(
                (a, b) => (b.numericId ?? 0) - (a.numericId ?? 0)
              );
            }
            try {
              window.localStorage.setItem(
                STORAGE_KEYS.offlinePack,
                JSON.stringify(nextList.slice(0, 30))
              );
            } catch {
              // Ignore quota limits
            }
            return nextList;
          });
          setIsLiveConnected(true);
        } else {
          setArticles((prev) => (prev.length > 0 ? prev : FALLBACK_ARTICLES));
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Network error';
        setLoadError(message);
        setArticles((prev) => (prev.length > 0 ? prev : FALLBACK_ARTICLES));
      } finally {
        setIsLoadingFeed(false);
        setIsRefreshing(false);
      }
    },
    [offlineMode]
  );

  // Initial live load from alhqyq.com
  useEffect(() => {
    void fetchFeed('all', false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load full article body when user opens a live article (skipped in offline mode if cached)
  useEffect(() => {
    if (!selectedArticleId) return;
    if (!/^\d{1,10}$/.test(selectedArticleId)) return;
    if (articleDetails[selectedArticleId]) return;
    if (offlineMode || !navigator.onLine) return;

    let cancelled = false;
    setIsLoadingArticle(true);

    fetch(`/api/article/${selectedArticleId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ article?: ApiArticleSummary }>;
      })
      .then((payload) => {
        if (cancelled || !payload.article) return;
        const fullArticle = mapApiSummaryToArticle(payload.article, 1);
        setArticleDetails((prev) => ({
          ...prev,
          [selectedArticleId]: fullArticle,
        }));
      })
      .catch(() => {
        // Keep cached summary body
      })
      .finally(() => {
        if (!cancelled) setIsLoadingArticle(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedArticleId, articleDetails, offlineMode]);

  // Sync full offline package (downloads top 8 full articles + caches images in Cache API)
  const handleSyncOfflinePack = async () => {
    setIsSyncingOffline(true);
    try {
      const topIds = articles
        .filter((a) => /^\d{1,10}$/.test(a.id))
        .slice(0, 8)
        .map((a) => a.id);

      const results = await Promise.allSettled(
        topIds.map(async (id) => {
          const res = await fetch(`/api/article/${id}`);
          if (!res.ok) return null;
          const payload = (await res.json()) as { article?: ApiArticleSummary };
          return payload.article ? mapApiSummaryToArticle(payload.article, 1) : null;
        })
      );

      const hydratedMap: Record<string, Article> = { ...articleDetails };
      for (const r of results) {
        if (r.status === 'fulfilled' && r.value) {
          hydratedMap[r.value.id] = r.value;
        }
      }
      setArticleDetails(hydratedMap);

      const mergedArticles = articles.map((a) => hydratedMap[a.id] ?? a);
      setArticles(mergedArticles);

      const syncedTime = new Date().toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setOfflineLastSynced(syncedTime);

      try {
        window.localStorage.setItem(
          STORAGE_KEYS.offlinePack,
          JSON.stringify(mergedArticles.slice(0, 30))
        );
        window.localStorage.setItem(STORAGE_KEYS.offlineMeta, JSON.stringify(syncedTime));
      } catch {
        // Ignore quota limits
      }

      if ('caches' in window) {
        const cache = await caches.open('alhqyq-offline-images-v1');
        const imgUrls = mergedArticles
          .slice(0, 12)
          .map((a) => a.image)
          .filter((u): u is string => Boolean(u && u.startsWith('/api/image')));
        await Promise.allSettled(imgUrls.map((u) => cache.add(u)));
      }
    } finally {
      setIsSyncingOffline(false);
    }
  };

  // Persist user states in localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(isDark));
    } catch {
      // Ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(savedIds));
      window.localStorage.setItem(STORAGE_KEYS.savedCache, JSON.stringify(savedSnapshots));
    } catch {
      // Ignore
    }
  }, [savedIds, savedSnapshots]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.fontScale, JSON.stringify(fontScale));
    } catch {
      // Ignore
    }
  }, [fontScale]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.comments, JSON.stringify(comments));
    } catch {
      // Ignore
    }
  }, [comments]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(readerProfile));
    } catch {
      // Ignore
    }
  }, [readerProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.adapted, JSON.stringify(adaptedMap));
    } catch {
      // Ignore
    }
  }, [adaptedMap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ideas, JSON.stringify(ideas));
    } catch {
      // Ignore
    }
  }, [ideas]);

  // Personalized ordering for "أخبرني الحقيقة" (Feature 13)
  const displayedArticles = useMemo(() => {
    if (!readerProfile.enabled) return articles;
    const prefCats = new Set(readerProfile.preferredCategories);
    const prefCities = readerProfile.preferredCities;

    const scoreArticle = (a: Article): number => {
      let score = 0;
      if (prefCats.has(a.category)) score += 30;
      for (const city of prefCities) {
        if (a.title.includes(city) || a.subtitle.includes(city)) {
          score += 25;
        }
      }
      if (readerProfile.readingDepth === 'deep' && (a.category === 'reports' || a.category === 'opinion')) {
        score += 10;
      }
      return score;
    };

    return [...articles].sort((a, b) => {
      const diff = scoreArticle(b) - scoreArticle(a);
      if (diff !== 0) return diff;
      return (b.numericId ?? 0) - (a.numericId ?? 0);
    });
  }, [articles, readerProfile]);

  const breakingItems: BreakingItem[] = useMemo(() => {
    if (displayedArticles.length === 0) return FALLBACK_BREAKING;
    return displayedArticles.slice(0, 6).map((a) => ({
      id: `brk-${a.id}`,
      time: a.timestampShort,
      text:
        readerProfile.adaptiveActive && adaptedMap[a.id]
          ? adaptedMap[a.id].adaptedTitle
          : a.title,
      articleId: a.id,
    }));
  }, [displayedArticles, readerProfile.adaptiveActive, adaptedMap]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches || breakingItems.length <= 1) return;
    const timer = window.setInterval(() => {
      setBreakingIndex((prev) => (prev + 1) % breakingItems.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [breakingItems.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSavedDrawerOpen(false);
        setSubscribeOpen(false);
        setAboutOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const selectedArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return (
      articleDetails[selectedArticleId] ??
      articles.find((a) => a.id === selectedArticleId) ??
      savedSnapshots[selectedArticleId] ??
      null
    );
  }, [selectedArticleId, articleDetails, articles, savedSnapshots]);

  const savedArticles = useMemo(() => {
    return savedIds
      .map(
        (id) =>
          articleDetails[id] ??
          articles.find((a) => a.id === id) ??
          savedSnapshots[id]
      )
      .filter((item): item is Article => Boolean(item));
  }, [savedIds, articleDetails, articles, savedSnapshots]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    const sameCategory = articles.filter(
      (a) => a.id !== selectedArticle.id && a.category === selectedArticle.category
    );
    const others = articles.filter(
      (a) => a.id !== selectedArticle.id && a.category !== selectedArticle.category
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [selectedArticle, articles]);

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      const snapshot =
        articleDetails[id] ?? articles.find((a) => a.id === id) ?? savedSnapshots[id];
      if (snapshot) {
        setSavedSnapshots((map) => ({ ...map, [id]: snapshot }));
      }
      return [id, ...prev];
    });
  };

  const handleSelectWorkspace = (view: WorkspaceView) => {
    setSelectedArticleId(null);
    setWorkspaceView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (category: CategoryId) => {
    setSelectedArticleId(null);
    setWorkspaceView('frontpage');
    setActiveCategory(category);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (category !== 'all') {
      const hasSectionItems = articles.some((a) => a.category === category);
      if (!hasSectionItems && !offlineMode) {
        void fetchFeed(category, false);
      }
    }
  };

  const handleGoHome = () => {
    setSelectedArticleId(null);
    setWorkspaceView('frontpage');
    setActiveCategory('all');
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenArticle = (id: string) => {
    setWorkspaceView('frontpage');
    setSelectedArticleId(id);
  };

  const handleAddComment = (
    articleId: string,
    authorName: string,
    content: string
  ) => {
    const newComment: ReaderComment = {
      id: `c-${Date.now()}`,
      articleId,
      authorName,
      content,
      createdAt: 'الآن',
    };
    setComments((prev) => [newComment, ...prev]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0E0E0F] text-neutral-950 dark:text-[#F4F4F2] transition-colors duration-200">
      <TopBar
        workspaceView={workspaceView}
        activeCategory={selectedArticle ? selectedArticle.category : activeCategory}
        onSelectWorkspace={handleSelectWorkspace}
        onSelectCategory={handleSelectCategory}
        onGoHome={handleGoHome}
        onOpenSubscribe={() => setSubscribeOpen(true)}
      />

      <EditionBar
        breakingItems={breakingItems}
        breakingIndex={breakingIndex}
        onPrevBreaking={() =>
          setBreakingIndex(
            (prev) => (prev - 1 + breakingItems.length) % Math.max(1, breakingItems.length)
          )
        }
        onNextBreaking={() =>
          setBreakingIndex((prev) => (prev + 1) % Math.max(1, breakingItems.length))
        }
        onOpenArticle={handleOpenArticle}
        savedCount={savedIds.length}
        onOpenSaved={() => setSavedDrawerOpen(true)}
        searchOpen={searchOpen}
        onToggleSearch={() => {
          setSelectedArticleId(null);
          setWorkspaceView('frontpage');
          setSearchOpen((prev) => !prev);
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        isRefreshing={isRefreshing}
        onRefresh={() => void fetchFeed(activeCategory, true)}
      />

      <div className="flex-1">
        {selectedArticle ? (
          <ArticleReader
            article={selectedArticle}
            isLoadingBody={isLoadingArticle && !articleDetails[selectedArticle.id]}
            relatedArticles={relatedArticles}
            isSaved={savedIds.includes(selectedArticle.id)}
            onToggleSave={handleToggleSave}
            onBack={() => setSelectedArticleId(null)}
            onOpenArticle={handleOpenArticle}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
            comments={comments.filter((c) => c.articleId === selectedArticle.id)}
            onAddComment={handleAddComment}
          />
        ) : workspaceView === 'editorial' ? (
          <EditorialSuite articles={displayedArticles} />
        ) : workspaceView === 'strategy' ? (
          <StrategySuite
            articles={displayedArticles}
            ideas={ideas}
            onAddIdea={(idea) => setIdeas((prev) => [idea, ...prev])}
            onVoteIdea={(id) =>
              setIdeas((prev) =>
                prev.map((item) =>
                  item.id === id ? { ...item, votes: item.votes + 1 } : item
                )
              )
            }
          />
        ) : workspaceView === 'reader' ? (
          <ReaderSuite
            articles={displayedArticles}
            readerProfile={readerProfile}
            onUpdateProfile={setReaderProfile}
            adaptedMap={adaptedMap}
            onSaveAdaptedMap={(map, lens) => {
              setAdaptedMap(map);
              setReaderProfile((prev) => ({
                ...prev,
                adaptiveLens: lens,
                adaptiveActive: true,
              }));
            }}
            onGoFrontPage={() => handleSelectWorkspace('frontpage')}
            onOpenArticle={handleOpenArticle}
            offlineMode={offlineMode}
            onToggleOfflineMode={setOfflineMode}
            isBrowserOnline={isBrowserOnline}
            offlineArticlesCount={articles.length}
            offlineLastSynced={offlineLastSynced}
            isSyncingOffline={isSyncingOffline}
            onSyncOfflinePack={() => void handleSyncOfflinePack()}
          />
        ) : (
          <FrontPage
            articles={displayedArticles}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectCategory}
            searchOpen={searchOpen}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onClearSearch={() => setSearchQuery('')}
            savedIds={savedIds}
            onToggleSave={handleToggleSave}
            onOpenArticle={handleOpenArticle}
            isLoading={isLoadingFeed}
            isLiveConnected={isLiveConnected}
            loadError={loadError}
            onRetryFetch={() => void fetchFeed(activeCategory, true)}
            onSelectWorkspace={handleSelectWorkspace}
            readerProfile={readerProfile}
            adaptedMap={adaptedMap}
            offlineMode={offlineMode}
          />
        )}
      </div>

      <Footer
        onSelectCategory={handleSelectCategory}
        onOpenSubscribe={() => setSubscribeOpen(true)}
        onOpenAbout={() => setAboutOpen(true)}
      />

      <SavedDrawer
        open={savedDrawerOpen}
        onClose={() => setSavedDrawerOpen(false)}
        savedArticles={savedArticles}
        onOpenArticle={handleOpenArticle}
        onToggleSave={handleToggleSave}
      />

      <SubscribeModal
        open={subscribeOpen}
        onClose={() => setSubscribeOpen(false)}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
