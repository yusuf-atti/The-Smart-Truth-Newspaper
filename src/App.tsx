import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ARTICLES as FALLBACK_ARTICLES,
  BREAKING_NEWS as FALLBACK_BREAKING,
} from './data/articles';
import { Article, BreakingItem, CategoryId, FontScale, ReaderComment } from './types/news';
import { AudienceIdea, ReaderProfile, WorkspaceView } from './types/features';
import {
  CloudUserProfile,
  auth,
  createAudienceIdeaInCloud,
  deleteArticleComment,
  ensureUserProfile,
  isFirebaseConfigured,
  loadCommentsForArticle,
  loadPublicIdeas,
  loadSavedArticles,
  postArticleComment,
  removeSavedArticleFromCloud,
  saveArticleToCloud,
  signInWithGoogle,
  signOutReader,
  updateUserIdentity,
  updateUserNewsletterDigests,
  updateUserReaderPreferences,
  upvoteAudienceIdeaAtomic,
} from './lib/firebase';
import { TopBar } from './components/TopBar';
import { EditionBar } from './components/EditionBar';
import { FrontPage } from './components/FrontPage';
import { ArticleReader } from './components/ArticleReader';
import { EditorialSuite } from './components/EditorialSuite';
import { StrategySuite } from './components/StrategySuite';
import { ReaderSuite } from './components/ReaderSuite';
import { Footer } from './components/Footer';
import { AboutModal, SavedDrawer, SubscribeModal } from './components/Overlays';
import { AuthModal } from './components/AuthModal';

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
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Firebase Auth & Cloud Profile state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const hydratedProfileFromCloud = useRef(false);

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

  // Auth Readiness Gate: subscribe to Firebase Auth state (safe if unconfigured)
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudProfile(null);
        hydratedProfileFromCloud.current = false;
      }
    });
    return unsubscribe;
  }, []);

  // Hydrate cloud profile + saved articles once auth is ready & user signed in
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;

    const hydrateUserData = async () => {
      try {
        const { profile } = await ensureUserProfile(user, readerProfile);
        if (cancelled) return;
        setCloudProfile(profile);
        hydratedProfileFromCloud.current = true;

        setReaderProfile((prev) => ({
          ...prev,
          enabled: profile.personalizationEnabled,
          preferredCategories: profile.preferredCategories,
          preferredCities: profile.preferredCities,
          readingDepth: profile.readingDepth,
          adaptiveLens: profile.adaptiveLens || prev.adaptiveLens,
          adaptiveActive: profile.adaptiveActive,
        }));

        const cloudSaved = await loadSavedArticles(user.uid);
        if (cancelled) return;
        if (cloudSaved.length > 0) {
          setSavedIds((prev) => {
            const merged = Array.from(new Set([...cloudSaved.map((a) => a.id), ...prev]));
            return merged;
          });
          setSavedSnapshots((prev) => {
            const next = { ...prev };
            for (const item of cloudSaved) {
              if (!next[item.id]) next[item.id] = item;
            }
            return next;
          });
        }
      } catch (err) {
        console.error('Failed to sync reader account data:', err);
      }
    };

    void hydrateUserData();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  // Debounced sync of reader preferences to Firestore (>= 1.2s, skips initial hydration write)
  useEffect(() => {
    if (!authReady || !user || !hydratedProfileFromCloud.current) return;
    const timer = window.setTimeout(() => {
      void updateUserReaderPreferences(user.uid, readerProfile).catch(() => {
        // Non-blocking background sync
      });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [authReady, user, readerProfile]);

  // Load public Smart Ideas Box entries from Firestore once on startup
  useEffect(() => {
    if (!authReady || !isFirebaseConfigured) return;
    let cancelled = false;
    loadPublicIdeas()
      .then((cloudIdeas) => {
        if (cancelled || cloudIdeas.length === 0) return;
        setIdeas((prev) => {
          const seen = new Set(cloudIdeas.map((i) => i.id));
          const merged = [...cloudIdeas, ...prev.filter((i) => !seen.has(i.id))];
          return merged.sort((a, b) => b.votes - a.votes);
        });
      })
      .catch(() => {
        // Keep local/seed ideas on network offline
      });
    return () => {
      cancelled = true;
    };
  }, [authReady]);

  // Load public comments for active article from Firestore
  useEffect(() => {
    if (!authReady || !selectedArticleId || !isFirebaseConfigured) return;
    let cancelled = false;
    loadCommentsForArticle(selectedArticleId)
      .then((cloudComments) => {
        if (cancelled) return;
        setComments((prev) => {
          const otherArticleComments = prev.filter(
            (c) => c.articleId !== selectedArticleId
          );
          return [...cloudComments, ...otherArticleComments];
        });
      })
      .catch(() => {
        // Keep locally cached comments if offline
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, selectedArticleId]);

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
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error(`Static mode (${res.status})`);
        }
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
        setAuthModalOpen(false);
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

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('حظر المتصفح النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.');
      } else {
        setAuthError('تعذر تسجيل الدخول عبر Google حالياً، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutReader();
    setAuthModalOpen(false);
  };

  const handleUpdateProfileDetails = async (displayName: string, city: string) => {
    if (!user) return;
    await updateUserIdentity(user.uid, {
      displayName,
      city,
      email: user.email || cloudProfile?.email || '',
    });
    setCloudProfile((prev) =>
      prev ? { ...prev, displayName, city } : prev
    );
  };

  const handleSaveNewsletterDigests = async (digests: string[]) => {
    if (!user) return;
    await updateUserNewsletterDigests(user.uid, digests);
    setCloudProfile((prev) =>
      prev ? { ...prev, newsletterDigests: digests } : prev
    );
  };

  const handleToggleSave = (id: string) => {
    const alreadySaved = savedIds.includes(id);
    const snapshot =
      articleDetails[id] ?? articles.find((a) => a.id === id) ?? savedSnapshots[id];

    setSavedIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (snapshot) {
        setSavedSnapshots((map) => ({ ...map, [id]: snapshot }));
      }
      return [id, ...prev];
    });

    if (user) {
      if (alreadySaved) {
        void removeSavedArticleFromCloud(user.uid, id).catch(() => {
          // Local state remains consistent
        });
      } else if (snapshot) {
        void saveArticleToCloud(user.uid, snapshot).catch(() => {
          // Local state remains consistent
        });
      }
    }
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

  const handleAddComment = async (
    articleId: string,
    authorName: string,
    content: string
  ) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const created = await postArticleComment(user.uid, authorName, articleId, content);
    setComments((prev) => [created, ...prev]);
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!user) return;
    await deleteArticleComment(commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  };

  const handleAddIdea = async (idea: AudienceIdea) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const saved = await createAudienceIdeaInCloud(user.uid, idea);
    setIdeas((prev) => [saved, ...prev]);
  };

  const handleVoteIdea = async (id: string) => {
    const target = ideas.find((i) => i.id === id);
    if (!target) return;
    if (target.isCloud) {
      if (!user) {
        setAuthModalOpen(true);
        return;
      }
      const outcome = await upvoteAudienceIdeaAtomic(user.uid, id);
      if (outcome === 'voted') {
        setIdeas((prev) =>
          prev.map((item) =>
            item.id === id ? { ...item, votes: item.votes + 1 } : item
          )
        );
      }
      return;
    }
    setIdeas((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, votes: item.votes + 1 } : item
      )
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#0E0E0F] text-neutral-950 dark:text-[#F4F4F2] transition-colors duration-200">
      <TopBar
        workspaceView={workspaceView}
        activeCategory={selectedArticle ? selectedArticle.category : activeCategory}
        onSelectWorkspace={handleSelectWorkspace}
        onSelectCategory={handleSelectCategory}
        onGoHome={handleGoHome}
        authUser={
          user
            ? {
                displayName: cloudProfile?.displayName || user.displayName || 'حسابي',
                photoURL: user.photoURL,
              }
            : null
        }
        onOpenAuth={() => setAuthModalOpen(true)}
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
        onOpenSubscribe={() => setSubscribeOpen(true)}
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
            onDeleteComment={handleDeleteComment}
            currentUserId={user?.uid}
            currentUserName={cloudProfile?.displayName || user?.displayName || undefined}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        ) : workspaceView === 'editorial' ? (
          <EditorialSuite articles={displayedArticles} />
        ) : workspaceView === 'strategy' ? (
          <StrategySuite
            articles={displayedArticles}
            ideas={ideas}
            onAddIdea={handleAddIdea}
            onVoteIdea={handleVoteIdea}
            isSignedIn={Boolean(user)}
            currentUserName={cloudProfile?.displayName || user?.displayName || undefined}
            currentUserCity={cloudProfile?.city || undefined}
            onOpenAuth={() => setAuthModalOpen(true)}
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
        defaultEmail={cloudProfile?.email || user?.email || undefined}
        initialDigests={cloudProfile?.newsletterDigests}
        onSaveDigests={user ? handleSaveNewsletterDigests : undefined}
      />

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        user={user}
        cloudProfile={cloudProfile}
        authLoading={authLoading}
        authError={authError}
        savedCount={savedIds.length}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOut}
        onUpdateProfileDetails={handleUpdateProfileDetails}
        onOpenSaved={() => setSavedDrawerOpen(true)}
        onOpenSubscribe={() => setSubscribeOpen(true)}
        onOpenPersonalization={() => handleSelectWorkspace('reader')}
      />
    </div>
  );
}
