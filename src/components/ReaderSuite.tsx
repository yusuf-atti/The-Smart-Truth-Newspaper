import { useRef, useState } from 'react';
import {
  BookMarked,
  Check,
  Download,
  ExternalLink,
  Headphones,
  Loader2,
  SlidersHorizontal,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Article } from '../types/news';
import { CATEGORIES } from '../data/articles';
import { GroundingSource, ReaderProfile } from '../types/features';
import {
  callNewsroomApi,
  fallbackAdaptiveHeadlines,
  fallbackAudioBriefScript,
  fallbackSourceBot,
} from '../lib/aiClient';

interface ReaderSuiteProps {
  articles: Article[];
  readerProfile: ReaderProfile;
  onUpdateProfile: (next: ReaderProfile) => void;
  adaptedMap: Record<string, { adaptedTitle: string; whyItMatters: string }>;
  onSaveAdaptedMap: (
    next: Record<string, { adaptedTitle: string; whyItMatters: string }>,
    lens: string
  ) => void;
  onGoFrontPage: () => void;
  onOpenArticle: (id: string) => void;
  offlineMode: boolean;
  onToggleOfflineMode: (val: boolean) => void;
  isBrowserOnline: boolean;
  offlineArticlesCount: number;
  offlineLastSynced: string | null;
  isSyncingOffline: boolean;
  onSyncOfflinePack: () => void;
}

type ReaderToolId = 'adaptive' | 'audio' | 'personalize' | 'sources' | 'offline';

const TOOLS: { id: ReaderToolId; num: string; title: string; summary: string }[] = [
  {
    id: 'adaptive',
    num: '٠١',
    title: 'العنوان المتكيف',
    summary: 'إعادة صياغة العناوين حسب اهتمام القارئ دون إخلال بالوقائع',
  },
  {
    id: 'audio',
    num: '٠٢',
    title: 'الموجز الصوتي',
    summary: 'نشرة إخبارية يومية مسموعة تُولّد مباشرة من عناوين alhqyq.com',
  },
  {
    id: 'personalize',
    num: '٠٣',
    title: 'أخبرني الحقيقة',
    summary: 'تخصيص الصفحة الرئيسية حسب أقسامك ومدنك وعمق القراءة المفضل',
  },
  {
    id: 'sources',
    num: '٠٤',
    title: 'روبوت المصادر',
    summary: 'إدراج المراجع الرسمية والروابط الموثّقة تلقائياً لأي خبر',
  },
  {
    id: 'offline',
    num: '٠٥',
    title: 'الوضع غير المتصل',
    summary: 'مزامنة وحفظ العدد الكامل لتصفح الأخبار بدون اتصال بالإنترنت',
  },
];

const LENS_OPTIONS = [
  'محلي وخدمي (ما يهم المواطن وحياته اليومية)',
  'اقتصادي واستثماري (الأثر المالي والفرص)',
  'سريع ومختصر (الخلاصة المباشرة في أقل كلمات)',
  'تقني ومستقبلي (الأبعاد التقنية والابتكار)',
  'تحليلي معمّق (الخلفية والسياق العام)',
];

const SAUDI_CITIES = [
  'الرياض',
  'جازان',
  'جدة',
  'حائل',
  'مكة',
  'العلا',
  'الباحة',
  'الحدود الشمالية',
  'الدمام',
  'أبها',
];

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ReaderSuite({
  articles,
  readerProfile,
  onUpdateProfile,
  adaptedMap,
  onSaveAdaptedMap,
  onGoFrontPage,
  onOpenArticle,
  offlineMode,
  onToggleOfflineMode,
  isBrowserOnline,
  offlineArticlesCount,
  offlineLastSynced,
  isSyncingOffline,
  onSyncOfflinePack,
}: ReaderSuiteProps) {
  const [activeTool, setActiveTool] = useState<ReaderToolId>('adaptive');

  // 11. Adaptive Headline state
  const [selectedLens, setSelectedLens] = useState(
    readerProfile.adaptiveLens || LENS_OPTIONS[0]
  );
  const [adaptLoading, setAdaptLoading] = useState(false);
  const [adaptError, setAdaptError] = useState('');

  // 12. Daily Audio Brief state
  const [voiceName, setVoiceName] = useState<'Kore' | 'Charon' | 'Puck'>('Kore');
  const [audioLoading, setAudioLoading] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [audioBrief, setAudioBrief] = useState<{
    script: string;
    audioUrl: string;
    generatedAt: string;
  } | null>(null);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 14. Source Bot state
  const [sourceArticleId, setSourceArticleId] = useState<string>(articles[0]?.id ?? '');
  const [sourceLoading, setSourceLoading] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const [sourceResult, setSourceResult] = useState<{
    annotatedSummary: string;
    sources: GroundingSource[];
  } | null>(null);

  const handleGenerateAdaptive = async () => {
    setAdaptLoading(true);
    setAdaptError('');
    try {
      const targetItems = articles.slice(0, 8).map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
      }));
      const data = await callNewsroomApi(
        '/api/ai/adaptive-headlines',
        { persona: selectedLens, items: targetItems },
        () => fallbackAdaptiveHeadlines(targetItems, selectedLens)
      );

      const map: Record<string, { adaptedTitle: string; whyItMatters: string }> = {};
      for (const item of data.adapted ?? []) {
        map[item.id] = {
          adaptedTitle: item.adaptedTitle,
          whyItMatters: item.whyItMatters,
        };
      }
      onSaveAdaptedMap(map, selectedLens);
    } catch (err) {
      setAdaptError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setAdaptLoading(false);
    }
  };

  const handleGenerateAudioBrief = async () => {
    setAudioLoading(true);
    setAudioError('');
    try {
      const headlines = articles.slice(0, 5).map((a) => ({
        title: a.title,
        categoryLabel: a.categoryLabel,
        subtitle: a.subtitle,
      }));
      const data = await callNewsroomApi<{
        script: string;
        audioBase64?: string;
        browserSpeechOnly?: boolean;
      }>(
        '/api/ai/audio-brief',
        { headlines, voiceName },
        () => fallbackAudioBriefScript(headlines)
      );

      let audioUrl = '';
      if (data.audioBase64) {
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'audio/wav' });
        audioUrl = URL.createObjectURL(blob);
      }

      setAudioBrief({
        script: data.script,
        audioUrl,
        generatedAt: new Date().toLocaleTimeString('ar-SA', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setAudioLoading(false);
    }
  };

  const handleBrowserSpeak = (scriptText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(scriptText);
    utterance.lang = 'ar-SA';
    utterance.rate = playbackRate;
    window.speechSynthesis.speak(utterance);
  };

  const handleBrowserStopSpeak = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleSetRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const togglePrefCategory = (catId: string) => {
    const exists = readerProfile.preferredCategories.includes(catId);
    const next = exists
      ? readerProfile.preferredCategories.filter((c) => c !== catId)
      : [...readerProfile.preferredCategories, catId];
    onUpdateProfile({
      ...readerProfile,
      enabled: next.length > 0 || readerProfile.preferredCities.length > 0,
      preferredCategories: next,
    });
  };

  const togglePrefCity = (city: string) => {
    const exists = readerProfile.preferredCities.includes(city);
    const next = exists
      ? readerProfile.preferredCities.filter((c) => c !== city)
      : [...readerProfile.preferredCities, city];
    onUpdateProfile({
      ...readerProfile,
      enabled: next.length > 0 || readerProfile.preferredCategories.length > 0,
      preferredCities: next,
    });
  };

  const handleRunSourceBot = async () => {
    const target = articles.find((a) => a.id === sourceArticleId) ?? articles[0];
    if (!target) {
      setSourceError('لا تتوفر أخبار حالياً.');
      return;
    }
    setSourceLoading(true);
    setSourceError('');
    try {
      const data = await callNewsroomApi(
        '/api/ai/source-bot',
        {
          title: target.title,
          content: target.body.join('\n') || target.subtitle,
        },
        () => fallbackSourceBot(target.title)
      );
      setSourceResult(data);
    } catch (err) {
      setSourceError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setSourceLoading(false);
    }
  };

  const activeMeta = TOOLS.find((t) => t.id === activeTool)!;
  const adaptedKeys = Object.keys(adaptedMap);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <header className="pb-6 border-b-2 border-neutral-950 dark:border-neutral-200 mb-8">
        <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
          القسم الثالث · خدمات القارئ الذكية والتخصيص
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-bold text-neutral-950 dark:text-white">
          تجربة القارئ
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 max-w-3xl leading-relaxed">
          خمس مزايا مصممة خصيصاً لقارئ صحيفة الحقيقة الإلكترونية: عناوين متكيفة، نشرة يومية مسموعة،
          صفحة رئيسية مخصصة، توثيق تلقائي للمصادر، وتصفح كامل بدون إنترنت.
        </p>
      </header>

      {/* 5-Tool Segmented Navigation */}
      <div
        role="tablist"
        aria-label="أدوات قسم تجربة القارئ"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-10"
      >
        {TOOLS.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => setActiveTool(tool.id)}
              className={`text-right p-4 border transition-colors ${
                isActive
                  ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950 dark:border-white'
                  : 'bg-[#F7F7F6] dark:bg-[#141416] text-neutral-900 dark:text-neutral-100 border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600'
              }`}
            >
              <div
                className={`font-editorial text-lg font-bold tabular-nums mb-1 ${
                  isActive
                    ? 'text-red-300 dark:text-[#991B1B]'
                    : 'text-[#991B1B] dark:text-red-400'
                }`}
              >
                {tool.num}.
              </div>
              <div className="font-editorial text-lg font-bold leading-snug">
                {tool.title}
              </div>
              <p
                className={`text-xs mt-1.5 leading-relaxed ${
                  isActive
                    ? 'text-neutral-300 dark:text-neutral-600'
                    : 'text-neutral-600 dark:text-neutral-400'
                }`}
              >
                {tool.summary}
              </p>
            </button>
          );
        })}
      </div>

      <div className="mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-800 flex items-baseline justify-between gap-4">
        <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
          {activeMeta.num}. {activeMeta.title}
        </h2>
        <span className="text-xs text-neutral-500 dark:text-neutral-400">
          {activeMeta.summary}
        </span>
      </div>

      {/* TOOL 11: العنوان المتكيف */}
      {activeTool === 'adaptive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                اختر عدسة اهتمامك لتكييف العناوين
              </legend>
              {LENS_OPTIONS.map((lens) => (
                <label
                  key={lens}
                  className={`flex items-start gap-3 p-3.5 border cursor-pointer text-xs transition-colors ${
                    selectedLens === lens
                      ? 'border-neutral-950 dark:border-neutral-200 bg-neutral-50 dark:bg-neutral-900'
                      : 'border-neutral-200 dark:border-neutral-800'
                  }`}
                >
                  <input
                    type="radio"
                    name="adaptive-lens"
                    checked={selectedLens === lens}
                    onChange={() => setSelectedLens(lens)}
                    className="mt-0.5 accent-[#991B1B]"
                  />
                  <span className="text-neutral-900 dark:text-neutral-100 leading-relaxed">
                    {lens}
                  </span>
                </label>
              ))}
            </fieldset>

            {adaptError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {adaptError}
              </p>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleGenerateAdaptive}
                disabled={adaptLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
              >
                {adaptLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{adaptLoading ? 'جارٍ تكييف العناوين...' : 'تكييف عناوين العدد الآن'}</span>
              </button>

              {adaptedKeys.length > 0 && (
                <button
                  type="button"
                  onClick={onGoFrontPage}
                  className="px-4 py-2.5 text-xs font-semibold border border-neutral-950 dark:border-neutral-200 text-neutral-950 dark:text-white hover:bg-neutral-950 hover:text-white dark:hover:bg-white dark:hover:text-neutral-950 transition-colors min-h-[42px]"
                >
                  معاينة على الصفحة الرئيسية
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {adaptedKeys.length > 0 ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800 text-xs">
                  <span className="font-semibold text-[#991B1B] dark:text-red-400">
                    تم تكييف {adaptedKeys.length} عناوين وتفعيلها على الصفحة الرئيسية
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProfile({
                        ...readerProfile,
                        adaptiveActive: !readerProfile.adaptiveActive,
                      })
                    }
                    className="font-semibold text-neutral-900 dark:text-neutral-100 underline"
                  >
                    {readerProfile.adaptiveActive ? 'إيقاف التكييف' : 'تفعيل التكييف'}
                  </button>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {articles
                    .filter((a) => Boolean(adaptedMap[a.id]))
                    .map((a) => (
                      <div key={a.id} className="py-4 space-y-1.5">
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          الأصل: {a.title}
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenArticle(a.id)}
                          className="text-right font-editorial text-xl font-bold text-neutral-950 dark:text-white hover:text-[#991B1B] dark:hover:text-red-400 block"
                        >
                          {adaptedMap[a.id].adaptedTitle}
                        </button>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                          لماذا يهمك: {adaptedMap[a.id].whyItMatters}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <Sparkles className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  عناوين مصاغة وفق زاوية اهتمامك
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  اختر العدسة المفضلة واضغط «تكييف عناوين العدد» لتحديث عناوين الصفحة الرئيسية
                  بأمانة صحافية تامة.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 12: الموجز الصوتي */}
      {activeTool === 'audio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <span className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                اختر نبرة المذيع الصوتي
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'Kore', label: 'نشرة رصينة' },
                    { id: 'Charon', label: 'صوت إذاعي عميق' },
                    { id: 'Puck', label: 'إيقاع حيوي' },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoiceName(v.id)}
                    className={`px-3 py-2.5 text-xs font-medium border transition-colors ${
                      voiceName === v.id
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] text-xs text-neutral-600 dark:text-neutral-400 space-y-2">
              <div className="font-semibold text-neutral-950 dark:text-white">
                الأخبار التي ستُقرأ في النشرة اليومية:
              </div>
              <ol className="space-y-1.5">
                {articles.slice(0, 5).map((a, idx) => (
                  <li key={a.id} className="truncate">
                    {idx + 1}. {a.title}
                  </li>
                ))}
              </ol>
            </div>

            {audioError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {audioError}
              </p>
            )}

            <button
              type="button"
              onClick={handleGenerateAudioBrief}
              disabled={audioLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {audioLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Headphones className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{audioLoading ? 'جارٍ إنتاج النشرة الصوتية...' : 'توليد الموجز الصوتي اليومي'}</span>
            </button>
          </div>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {audioBrief ? (
              <div className="space-y-6">
                <div className="p-6 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                        الموجز الصوتي اليومي · صحيفة الحقيقة الإلكترونية
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 tabular-nums">
                        أُنتج الساعة {audioBrief.generatedAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {[1, 1.25, 1.5].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => handleSetRate(rate)}
                          className={`px-2.5 py-1 text-xs border tabular-nums ${
                            playbackRate === rate
                              ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                              : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {audioBrief.audioUrl ? (
                    <>
                      <audio
                        ref={audioRef}
                        controls
                        src={audioBrief.audioUrl}
                        className="w-full"
                      />

                      <div className="flex justify-end">
                        <a
                          href={audioBrief.audioUrl}
                          download="alhqyq-daily-brief.wav"
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#991B1B] dark:text-red-400 hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>تنزيل النشرة الصوتية (WAV)</span>
                        </a>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => handleBrowserSpeak(audioBrief.script)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors min-h-[38px]"
                      >
                        <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>تشغيل القراءة الصوتية بالمتصفح</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleBrowserStopSpeak}
                        className="px-3.5 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950 dark:hover:border-neutral-300 transition-colors min-h-[38px]"
                      >
                        إيقاف
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                    نص النشرة المقروءة
                  </h3>
                  <p className="text-[1.05rem] leading-[1.95] text-neutral-800 dark:text-neutral-200 whitespace-pre-line">
                    {audioBrief.script}
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <Headphones className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  استمع إلى خلاصة أخبار اليوم بصوت إذاعي واضح
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  يجمع الموجز الصوتي أبرز ٥ أخبار مباشرة من صحيفة الحقيقة ويحولها إلى نشرة يومية
                  مسموعة قابلة للتشغيل والتنزيل.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 13: أخبرني الحقيقة */}
      {activeTool === 'personalize' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                ١. اختر أقسامك المفضلة في صحيفة الحقيقة
              </h3>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => {
                  const active = readerProfile.preferredCategories.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => togglePrefCategory(cat.id)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors min-h-[38px] ${
                        active
                          ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                          : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                ٢. اختر المدن والمناطق التي تتابع أخبارها أولاً
              </h3>
              <div className="flex flex-wrap gap-2">
                {SAUDI_CITIES.map((city) => {
                  const active = readerProfile.preferredCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => togglePrefCity(city)}
                      className={`px-3.5 py-2 text-xs font-medium border transition-colors min-h-[38px] ${
                        active
                          ? 'bg-[#991B1B] text-white border-[#991B1B] dark:bg-red-700'
                          : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                ٣. عمق التغطية المفضل
              </h3>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'brief', label: 'موجز سريع' },
                    { id: 'balanced', label: 'متوازن' },
                    { id: 'deep', label: 'تقارير ومقالات مطوّلة' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      onUpdateProfile({ ...readerProfile, readingDepth: d.id, enabled: true })
                    }
                    className={`px-4 py-2 text-xs font-medium border transition-colors min-h-[38px] ${
                      readerProfile.readingDepth === d.id
                        ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                        : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  onUpdateProfile({ ...readerProfile, enabled: true });
                  onGoFrontPage();
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] min-h-[42px]"
              >
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                <span>تطبيق التخصيص على الصفحة الرئيسية</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateProfile({
                    ...readerProfile,
                    enabled: false,
                    preferredCategories: [],
                    preferredCities: [],
                    readingDepth: 'balanced',
                  })
                }
                className="px-4 py-2.5 text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950 min-h-[42px]"
              >
                إعادة الترتيب الافتراضي
              </button>
            </div>
          </div>

          <aside className="lg:col-span-5 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8 space-y-4">
            <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
              ملخص طبعتك الخاصة «أخبرني الحقيقة»
            </h3>
            <div className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-3 text-xs text-neutral-700 dark:text-neutral-300">
              <div className="flex items-center justify-between">
                <span>حالة التخصيص</span>
                <span className="font-semibold text-[#991B1B] dark:text-red-400">
                  {readerProfile.enabled ? 'مفعّل على الصفحة الرئيسية' : 'غير مفعّل'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>الأقسام المختارة</span>
                <span className="tabular-nums font-semibold">
                  {readerProfile.preferredCategories.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>المدن المفضلة</span>
                <span className="tabular-nums font-semibold">
                  {readerProfile.preferredCities.length}
                </span>
              </div>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
              تُحفظ اختياراتك محلياً على جهازك، وتُعيد الصفحة الرئيسية ترتيب الأخبار الواردة من
              alhqyq.com لإبراز ما يهمك أولاً في أعلى الطبعة.
            </p>
          </aside>
        </div>
      )}

      {/* TOOL 14: روبوت المصادر */}
      {activeTool === 'sources' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <div>
              <label
                htmlFor="source-article-select"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2"
              >
                اختر خبراً لإدراج المراجع والمصادر تلقائياً
              </label>
              <select
                id="source-article-select"
                value={sourceArticleId}
                onChange={(e) => setSourceArticleId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                {articles.slice(0, 15).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title.slice(0, 62)}
                  </option>
                ))}
              </select>
            </div>

            {sourceError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {sourceError}
              </p>
            )}

            <button
              type="button"
              onClick={handleRunSourceBot}
              disabled={sourceLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {sourceLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <BookMarked className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{sourceLoading ? 'جارٍ البحث عن المراجع...' : 'إدراج المراجع والمصادر تلقائياً'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {sourceResult ? (
              <div className="space-y-6">
                <div className="whitespace-pre-line text-[1.02rem] leading-[1.9] text-neutral-800 dark:text-neutral-200">
                  {sourceResult.annotatedSummary}
                </div>

                {sourceResult.sources.length > 0 && (
                  <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800">
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                      قائمة المراجع والروابط الموثّقة
                    </h3>
                    <ol className="space-y-2.5 text-xs">
                      {sourceResult.sources.map((src, i) =>
                        isSafeExternalUrl(src.uri) ? (
                          <li key={i} className="flex items-start gap-2">
                            <span className="font-semibold text-[#991B1B] dark:text-red-400 tabular-nums">
                              [{i + 1}]
                            </span>
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-neutral-900 dark:text-neutral-100 hover:text-[#991B1B] dark:hover:text-red-400 hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          </li>
                        ) : null
                      )}
                    </ol>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <BookMarked className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  توثيق مرجعي تلقائي للأخبار والتقارير
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  يستخرج روبوت المصادر الهوامش والجهات الرسمية والروابط الداعمة للخبر تلقائياً، كما
                  يمكنك تشغيله مباشرة داخل صفحة قراءة أي خبر.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 15: الوضع غير المتصل */}
      {activeTool === 'offline' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-600 dark:text-neutral-400">حالة الاتصال الحالية</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-950 dark:text-white">
                  {isBrowserOnline && !offlineMode ? (
                    <>
                      <Wifi className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                      <span>متصل بالموقع المباشر</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                      <span>وضع التصفح بدون إنترنت</span>
                    </>
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-neutral-600 dark:text-neutral-400">
                  الأخبار المخزنة للقراءة بدون إنترنت
                </span>
                <span className="font-bold text-neutral-950 dark:text-white">
                  {offlineArticlesCount} خبراً
                </span>
              </div>

              {offlineLastSynced && (
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-neutral-600 dark:text-neutral-400">آخر مزامنة للعدد</span>
                  <span className="text-neutral-800 dark:text-neutral-200">
                    {offlineLastSynced}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onSyncOfflinePack}
                disabled={isSyncingOffline}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
              >
                {isSyncingOffline ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {isSyncingOffline
                    ? 'جارٍ تنزيل العدد ونصوص الأخبار...'
                    : 'تنزيل عدد اليوم للقراءة بدون إنترنت'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleOfflineMode(!offlineMode)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border transition-colors min-h-[42px] ${
                  offlineMode
                    ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                    : 'border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200'
                }`}
              >
                {offlineMode ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>وضع عدم الاتصال مفعّل (إلغاء)</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-4 h-4" aria-hidden="true" />
                    <span>تفعيل التصفح بدون إنترنت</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 border-b border-neutral-200 dark:border-neutral-800 mb-2">
              النسخة المخزنة محلياً على جهازك
            </h3>
            {offlineArticlesCount === 0 ? (
              <p className="py-10 text-sm text-neutral-500 dark:text-neutral-400">
                اضغط «تنزيل عدد اليوم للقراءة بدون إنترنت» لتخزين أحدث الأخبار والنصوص الكاملة على
                جهازك وتصفحها في الطائرة أو عند انقطاع الشبكة.
              </p>
            ) : (
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {articles.slice(0, 8).map((a) => (
                  <li key={a.id} className="py-3.5 flex items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(a.id)}
                      className="text-right group flex-1"
                    >
                      <div className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                        {a.categoryLabel} · {a.timestampShort}
                      </div>
                      <div className="font-editorial text-lg font-bold text-neutral-950 dark:text-white group-hover:text-[#991B1B] dark:group-hover:text-red-400">
                        {a.title}
                      </div>
                    </button>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400 shrink-0">
                      متاح محلياً
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
