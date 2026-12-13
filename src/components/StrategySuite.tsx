import { FormEvent, useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  Award,
  Check,
  Copy,
  ExternalLink,
  Lightbulb,
  Loader2,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import { Article } from '../types/news';
import { AudienceIdea, GroundingSource } from '../types/features';

interface StrategySuiteProps {
  articles: Article[];
  ideas: AudienceIdea[];
  onAddIdea: (idea: AudienceIdea) => void;
  onVoteIdea: (id: string) => void;
}

type StrategyToolId = 'predictive' | 'impact' | 'writer' | 'ideas' | 'archive';

const TOOLS: { id: StrategyToolId; num: string; title: string; summary: string }[] = [
  {
    id: 'predictive',
    num: '٠١',
    title: 'الغرفة التنبؤية',
    summary: 'توقع التريندات والملفات الصاعدة قبل حدوثها خلال ٢٤–٧٢ ساعة',
  },
  {
    id: 'impact',
    num: '٠٢',
    title: 'مقياس الأثر',
    summary: 'قياس الأثر الاجتماعي والخدمي الحقيقي للخبر على القارئ والمجتمع',
  },
  {
    id: 'writer',
    num: '٠٣',
    title: 'لوحة الكاتب',
    summary: 'تحليل أداء غرفة الأخبار والمحررين وتقديم توجيه تحريري عملي',
  },
  {
    id: 'ideas',
    num: '٠٤',
    title: 'صندوق الأفكار',
    summary: 'استقبال مقترحات الجمهور الذكية وتصنيفها وتحويلها لخطط تغطية',
  },
  {
    id: 'archive',
    num: '٠٥',
    title: 'الأرشيف الحي',
    summary: 'إعادة تدوير المحتوى القديم القيّم في قوالب حديثة وبودكاست ومنصات تواصل',
  },
];

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function StrategySuite({
  articles,
  ideas,
  onAddIdea,
  onVoteIdea,
}: StrategySuiteProps) {
  const [activeTool, setActiveTool] = useState<StrategyToolId>('predictive');

  // 1. Predictive Room
  const [focusArea, setFocusArea] = useState('الشأن السعودي والمحلي');
  const [predLoading, setPredLoading] = useState(false);
  const [predError, setPredError] = useState('');
  const [predResult, setPredResult] = useState<{
    forecast: string;
    sources: GroundingSource[];
  } | null>(null);

  // 2. Impact Meter
  const [impactArticleId, setImpactArticleId] = useState<string>(articles[0]?.id ?? '');
  const [impactLoading, setImpactLoading] = useState(false);
  const [impactError, setImpactError] = useState('');
  const [impactResult, setImpactResult] = useState<{
    overallImpact: number;
    impactLevelLabel: string;
    dimensions: { name: string; score: number; explanation: string }[];
    affectedCommunities: string[];
    followUpAngles: string[];
  } | null>(null);

  // 3. Writer Dashboard & Coach
  const [coachArticleId, setCoachArticleId] = useState<string>(articles[0]?.id ?? '');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');
  const [coachResult, setCoachResult] = useState<{
    strengths: string[];
    growthAreas: string[];
    metrics: { label: string; score: number }[];
    coachingTip: string;
  } | null>(null);

  // 4. Smart Ideas Box
  const [ideaAuthor, setIdeaAuthor] = useState('');
  const [ideaCity, setIdeaCity] = useState('الرياض');
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaDetails, setIdeaDetails] = useState('');
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [ideaError, setIdeaError] = useState('');

  // 5. Living Archive
  const [archiveArticleId, setArchiveArticleId] = useState<string>(
    articles[articles.length - 1]?.id ?? articles[0]?.id ?? ''
  );
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [archiveError, setArchiveError] = useState('');
  const [archiveCopied, setArchiveCopied] = useState(false);
  const [archiveResult, setArchiveResult] = useState<{
    updatedHeadline: string;
    freshAngleBrief: string;
    xThread: string[];
    podcastScript: string;
    thenVsNowCard: string;
  } | null>(null);

  // Computed real newsroom stats from live alhqyq.com articles
  const sectionAnalytics = useMemo(() => {
    const map = new Map<
      string,
      { label: string; count: number; withImage: number; totalWords: number }
    >();
    for (const a of articles) {
      const existing = map.get(a.categoryLabel) ?? {
        label: a.categoryLabel,
        count: 0,
        withImage: 0,
        totalWords: 0,
      };
      existing.count += 1;
      if (a.image) existing.withImage += 1;
      existing.totalWords += a.title.split(/\s+/).length;
      map.set(a.categoryLabel, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [articles]);

  const handleRunPredictive = async (e: FormEvent) => {
    e.preventDefault();
    setPredLoading(true);
    setPredError('');
    try {
      const res = await fetch('/api/ai/predictive-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headlines: articles.slice(0, 12).map((a) => a.title),
          focusArea,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تشغيل الغرفة التنبؤية.');
      setPredResult(data);
    } catch (err) {
      setPredError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setPredLoading(false);
    }
  };

  const handleRunImpact = async () => {
    const target = articles.find((a) => a.id === impactArticleId) ?? articles[0];
    if (!target) {
      setImpactError('لا تتوفر أخبار حالياً للتحليل.');
      return;
    }
    setImpactLoading(true);
    setImpactError('');
    try {
      const res = await fetch('/api/ai/impact-meter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: target.title,
          content: target.body.join('\n') || target.subtitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر حساب مقياس الأثر.');
      setImpactResult(data);
    } catch (err) {
      setImpactError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setImpactLoading(false);
    }
  };

  const handleRunCoach = async () => {
    const target = articles.find((a) => a.id === coachArticleId) ?? articles[0];
    if (!target) {
      setCoachError('لا تتوفر مادة للتحليل.');
      return;
    }
    setCoachLoading(true);
    setCoachError('');
    try {
      const res = await fetch('/api/ai/writer-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          writerName: target.author.name,
          sampleTitle: target.title,
          sampleText: target.body.join('\n') || target.subtitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحليل أداء الكاتب.');
      setCoachResult(data);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setCoachLoading(false);
    }
  };

  const handleSubmitIdea = async (e: FormEvent) => {
    e.preventDefault();
    if (ideaTitle.trim().length < 4 || ideaDetails.trim().length < 10) {
      setIdeaError('يرجى كتابة عنوان وتفاصيل واضحة للمقترح.');
      return;
    }
    setIdeaLoading(true);
    setIdeaError('');
    try {
      const res = await fetch('/api/ai/ideas-box', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: ideaTitle.trim(),
          details: ideaDetails.trim(),
          city: ideaCity.trim(),
        }),
      });
      const triage = await res.json();
      if (!res.ok) throw new Error(triage.error || 'تعذر تحليل المقترح.');

      const newIdea: AudienceIdea = {
        id: `idea-${Date.now()}`,
        authorName: ideaAuthor.trim() || 'قارئ صحيفة الحقيقة',
        city: ideaCity.trim() || 'المملكة',
        title: ideaTitle.trim(),
        details: ideaDetails.trim(),
        createdAt: 'الآن',
        votes: 1,
        aiTriage: triage,
      };
      onAddIdea(newIdea);
      setIdeaTitle('');
      setIdeaDetails('');
    } catch (err) {
      setIdeaError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setIdeaLoading(false);
    }
  };

  const handleRunArchive = async () => {
    const target =
      articles.find((a) => a.id === archiveArticleId) ??
      articles[articles.length - 1] ??
      articles[0];
    if (!target) {
      setArchiveError('لا تتوفر مادة أرشيفية حالياً.');
      return;
    }
    setArchiveLoading(true);
    setArchiveError('');
    try {
      const res = await fetch('/api/ai/living-archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: target.title,
          publishedAt: target.publishedAt,
          content: target.body.join('\n') || target.subtitle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر إعادة تدوير المحتوى.');
      setArchiveResult(data);
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setArchiveLoading(false);
    }
  };

  const activeMeta = TOOLS.find((t) => t.id === activeTool)!;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <header className="pb-6 border-b-2 border-neutral-950 dark:border-neutral-200 mb-8">
        <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
          القسم الثاني · التخطيط الاستباقي والتحليل التحريري
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-bold text-neutral-950 dark:text-white">
          الاستراتيجية والاستباق
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 max-w-3xl leading-relaxed">
          خمس منظومات استراتيجية لاستشراف التريندات قبل حدوثها، قياس الأثر المجتمعي للخبر، تطوير أداء
          المحررين، إشراك الجمهور، وإحياء الأرشيف الصحافي.
        </p>
      </header>

      {/* 5-Tool Segmented Navigation */}
      <div
        role="tablist"
        aria-label="أدوات قسم الاستراتيجية والاستباق"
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

      {/* TOOL 6: الغرفة التنبؤية */}
      {activeTool === 'predictive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleRunPredictive} className="lg:col-span-4 space-y-5">
            <div>
              <label
                htmlFor="predictive-focus"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2"
              >
                نطاق الاستشراف والتريندات
              </label>
              <select
                id="predictive-focus"
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                <option value="الشأن السعودي والمحلي">الشأن السعودي والمحلي</option>
                <option value="الاقتصاد والطاقة والأسواق">الاقتصاد والطاقة والأسواق</option>
                <option value="الرياضة السعودية والقارية">الرياضة السعودية والقارية</option>
                <option value="التقنية والتحول الرقمي">التقنية والتحول الرقمي</option>
                <option value="السياحة والمواسم والطقس">السياحة والمواسم والطقس</option>
              </select>
            </div>

            <div className="p-4 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              تعتمد الغرفة التنبؤية على دمج أحدث <strong className="tabular-nums">{articles.slice(0, 12).length}</strong> عنواناً
              مباشراً من موقع <span dir="ltr">alhqyq.com</span> مع رصد البحث المباشر لاستشراف
              الموضوعات الصاعدة قبل تصدرها.
            </div>

            {predError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {predError}
              </p>
            )}

            <button
              type="submit"
              disabled={predLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {predLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <TrendingUp className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{predLoading ? 'جارٍ استشراف التريندات...' : 'تشغيل الاستشراف التنبؤي'}</span>
            </button>
          </form>

          <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {predResult ? (
              <div className="space-y-6">
                <div className="whitespace-pre-line text-[1.03rem] leading-[1.9] text-neutral-800 dark:text-neutral-200">
                  {predResult.forecast}
                </div>
                {predResult.sources.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                      مؤشرات ومصادر الرصد المبكر
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {predResult.sources.map((src, i) =>
                        isSafeExternalUrl(src.uri) ? (
                          <li key={i}>
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#991B1B] dark:text-red-400 hover:underline"
                            >
                              <span>{src.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          </li>
                        ) : null
                      )}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <TrendingUp className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  خريطة التوقعات الصحافية للـ ٧٢ ساعة القادمة
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  اختر القطاع المستهدف وشغّل الاستشراف التنبؤي للحصول على زوايا سبق صحافي مبكرة.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 7: مقياس الأثر */}
      {activeTool === 'impact' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <div>
              <label
                htmlFor="impact-article"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2"
              >
                اختر خبراً من صحيفة الحقيقة لقياس أثره
              </label>
              <select
                id="impact-article"
                value={impactArticleId}
                onChange={(e) => setImpactArticleId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                {articles.slice(0, 15).map((a) => (
                  <option key={a.id} value={a.id}>
                    [{a.categoryLabel}] {a.title.slice(0, 62)}
                  </option>
                ))}
              </select>
            </div>

            {impactError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {impactError}
              </p>
            )}

            <button
              type="button"
              onClick={handleRunImpact}
              disabled={impactLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {impactLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Activity className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{impactLoading ? 'جارٍ قياس الأثر...' : 'قياس الأثر الاجتماعي للخبر'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {impactResult ? (
              <div className="space-y-6">
                <div className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      مؤشر الأثر الاجتماعي الإجمالي
                    </div>
                    <div className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white mt-1">
                      {impactResult.impactLevelLabel}
                    </div>
                  </div>
                  <div className="font-editorial text-4xl font-bold text-[#991B1B] dark:text-red-400 tabular-nums">
                    {impactResult.overallImpact}/100
                  </div>
                </div>

                <div className="space-y-4">
                  {impactResult.dimensions.map((dim, idx) => (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-neutral-950 dark:text-white">
                          {dim.name}
                        </span>
                        <span className="font-semibold text-neutral-700 dark:text-neutral-300 tabular-nums">
                          {dim.score}%
                        </span>
                      </div>
                      <div className="h-2 bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full bg-[#991B1B] dark:bg-red-500"
                          style={{ width: `${Math.min(100, Math.max(0, dim.score))}%` }}
                        />
                      </div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                        {dim.explanation}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-neutral-200 dark:border-neutral-800 text-xs">
                  <div>
                    <h3 className="font-semibold text-neutral-950 dark:text-white mb-2">
                      الفئات المجتمعية المتأثرة مباشرة
                    </h3>
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {impactResult.affectedCommunities.join(' · ')}
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-neutral-950 dark:text-white mb-2">
                      زوايا متابعة ميدانية مقترحة
                    </h3>
                    <ul className="space-y-1.5 text-neutral-600 dark:text-neutral-400">
                      {impactResult.followUpAngles.map((angle, i) => (
                        <li key={i}>
                          {i + 1}. {angle}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <Activity className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  تقييم موضوعي لأثر الخبر على المواطن والمجتمع
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  اختر أي خبر مباشر من الصحيفة لتحليل نفعه العام وتأثيره الخدمي وزوايا المتابعة
                  المستحقة.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 8: لوحة الكاتب */}
      {activeTool === 'writer' && (
        <div className="space-y-10">
          {/* Live Section Cadence Table */}
          <section>
            <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white mb-4">
              مؤشرات تغطية الأقسام في العدد المباشر
            </h3>
            <div className="overflow-x-auto border border-neutral-200 dark:border-neutral-800">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#F7F7F6] dark:bg-[#141416] border-b border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                  <tr>
                    <th className="py-3 px-4 font-semibold">القسم</th>
                    <th className="py-3 px-4 font-semibold">المواد المنشورة</th>
                    <th className="py-3 px-4 font-semibold">التغطية المصورة</th>
                    <th className="py-3 px-4 font-semibold">متوسط طول العنوان (كلمة)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 tabular-nums">
                  {sectionAnalytics.map((row) => (
                    <tr key={row.label}>
                      <td className="py-3 px-4 font-semibold text-neutral-950 dark:text-white">
                        {row.label}
                      </td>
                      <td className="py-3 px-4 text-neutral-700 dark:text-neutral-300">
                        {row.count}
                      </td>
                      <td className="py-3 px-4 text-neutral-700 dark:text-neutral-300">
                        {Math.round((row.withImage / Math.max(1, row.count)) * 100)}%
                      </td>
                      <td className="py-3 px-4 text-neutral-700 dark:text-neutral-300">
                        {(row.totalWords / Math.max(1, row.count)).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Writer Coaching Panel */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-6 border-t border-neutral-200 dark:border-neutral-800">
            <div className="lg:col-span-4 space-y-4">
              <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                تقييم وتطوير أسلوب المحرر
              </h3>
              <select
                aria-label="اختيار مادة لتقييم أداء المحرر"
                value={coachArticleId}
                onChange={(e) => setCoachArticleId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                {articles.slice(0, 15).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title.slice(0, 62)}
                  </option>
                ))}
              </select>
              {coachError && (
                <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                  {coachError}
                </p>
              )}
              <button
                type="button"
                onClick={handleRunCoach}
                disabled={coachLoading}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
              >
                {coachLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Award className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{coachLoading ? 'جارٍ التحليل التحريري...' : 'تحليل أداء المادة وتوجيه الكاتب'}</span>
              </button>
            </div>

            <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
              {coachResult ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
                    {coachResult.metrics.map((m, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800"
                      >
                        <div className="text-xs text-neutral-500 dark:text-neutral-400">
                          {m.label}
                        </div>
                        <div className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white mt-1">
                          {m.score}%
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                    <div>
                      <h4 className="font-semibold text-neutral-950 dark:text-white mb-2">
                        نقاط القوة التحريرية
                      </h4>
                      <ul className="space-y-1.5 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        {coachResult.strengths.map((s, i) => (
                          <li key={i}>• {s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-semibold text-neutral-950 dark:text-white mb-2">
                        فرص التطوير والتحسين
                      </h4>
                      <ul className="space-y-1.5 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        {coachResult.growthAreas.map((g, i) => (
                          <li key={i}>• {g}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div className="p-4 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] text-sm text-neutral-800 dark:text-neutral-200 leading-relaxed">
                    <strong className="text-[#991B1B] dark:text-red-400">توصية التطوير: </strong>
                    {coachResult.coachingTip}
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6 text-xs text-neutral-500 dark:text-neutral-400">
                  اختر أي خبر واضغط «تحليل أداء المادة وتوجيه الكاتب» لاستخراج تقييم الأسلوب والوضوح
                  وقوة الصياغة.
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TOOL 9: صندوق الأفكار */}
      {activeTool === 'ideas' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleSubmitIdea} className="lg:col-span-5 space-y-4">
            <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
              اقترح موضوعاً أو تحقيقاً لصحيفة الحقيقة
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="idea-author" className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  اسمك (اختياري)
                </label>
                <input
                  id="idea-author"
                  type="text"
                  value={ideaAuthor}
                  onChange={(e) => setIdeaAuthor(e.target.value)}
                  placeholder="مثال: خالد العتيبي"
                  className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="idea-city" className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                  المدينة أو المنطقة
                </label>
                <input
                  id="idea-city"
                  type="text"
                  value={ideaCity}
                  onChange={(e) => setIdeaCity(e.target.value)}
                  placeholder="جازان، الرياض، حائل..."
                  className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="idea-title" className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                عنوان الفكرة أو القضية
              </label>
              <input
                id="idea-title"
                type="text"
                value={ideaTitle}
                onChange={(e) => setIdeaTitle(e.target.value)}
                placeholder="مثال: تطوير المسارات السياحية التراثية في القرى الجبلية"
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="idea-details" className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">
                التفاصيل ولماذا تهم القراء
              </label>
              <textarea
                id="idea-details"
                rows={4}
                value={ideaDetails}
                onChange={(e) => setIdeaDetails(e.target.value)}
                placeholder="اشرح فكرتك ليقوم النظام بتصنيفها واقتراح زاوية التغطية وأسئلة المقابلات..."
                className="w-full px-3 py-2 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            {ideaError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {ideaError}
              </p>
            )}

            <button
              type="submit"
              disabled={ideaLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {ideaLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Lightbulb className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{ideaLoading ? 'جارٍ التقييم والتصنيف...' : 'إرسال المقترح الذكي'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8 space-y-5">
            <div className="flex items-baseline justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
              <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                مقترحات الجمهور المصنّفة ({ideas.length})
              </h3>
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                صوّت للأفكار ذات الأولوية
              </span>
            </div>

            <div className="space-y-4">
              {ideas.map((idea) => (
                <article
                  key={idea.id}
                  className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                        <span className="font-semibold text-[#991B1B] dark:text-red-400">
                          {idea.aiTriage?.recommendedSection ?? 'تقارير الحقيقة'}
                        </span>{' '}
                        · {idea.city} · {idea.authorName} · {idea.createdAt}
                      </div>
                      <h4 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                        {idea.title}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => onVoteIdea(idea.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:border-[#991B1B] tabular-nums shrink-0 min-h-[36px]"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{idea.votes}</span>
                    </button>
                  </div>

                  <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {idea.details}
                  </p>

                  {idea.aiTriage && (
                    <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 text-xs space-y-1.5 text-neutral-600 dark:text-neutral-400">
                      <div>
                        <strong className="text-neutral-900 dark:text-neutral-100">
                          زاوية التغطية ({idea.aiTriage.priorityLabel}):{' '}
                        </strong>
                        {idea.aiTriage.editorialAngle}
                      </div>
                      {idea.aiTriage.interviewQuestions.length > 0 && (
                        <div>
                          <strong className="text-neutral-900 dark:text-neutral-100">
                            أسئلة مقترحة للمراسل:{' '}
                          </strong>
                          {idea.aiTriage.interviewQuestions.join(' — ')}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOOL 10: الأرشيف الحي */}
      {activeTool === 'archive' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-5">
            <div>
              <label
                htmlFor="archive-select"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2"
              >
                اختر مادة من أرشيف الحقيقة لإعادة تدويرها
              </label>
              <select
                id="archive-select"
                value={archiveArticleId}
                onChange={(e) => setArchiveArticleId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                {articles.map((a) => (
                  <option key={a.id} value={a.id}>
                    [{a.timestampShort}] {a.title.slice(0, 58)}
                  </option>
                ))}
              </select>
            </div>

            {archiveError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {archiveError}
              </p>
            )}

            <button
              type="button"
              onClick={handleRunArchive}
              disabled={archiveLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {archiveLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Archive className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{archiveLoading ? 'جارٍ إعادة التدوير...' : 'إحياء المحتوى بـ ٤ قوالب حديثة'}</span>
            </button>
          </div>

          <div className="lg:col-span-8 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {archiveResult ? (
              <div className="space-y-6">
                <div className="pb-4 border-b border-neutral-200 dark:border-neutral-800">
                  <div className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-1">
                    ١. زاوية متجددة للنشر اليوم
                  </div>
                  <h3 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
                    {archiveResult.updatedHeadline}
                  </h3>
                  <p className="text-sm text-neutral-700 dark:text-neutral-300 mt-2 leading-relaxed">
                    {archiveResult.freshAngleBrief}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-semibold text-neutral-950 dark:text-white">
                      ٢. سلسلة تغريدات لحساب @Al_hqyqa
                    </h4>
                    <button
                      type="button"
                      onClick={async () => {
                        await navigator.clipboard?.writeText(archiveResult.xThread.join('\n\n'));
                        setArchiveCopied(true);
                        window.setTimeout(() => setArchiveCopied(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 text-xs text-[#991B1B] dark:text-red-400 hover:underline"
                    >
                      {archiveCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{archiveCopied ? 'تم النسخ' : 'نسخ السلسلة'}</span>
                    </button>
                  </div>
                  <ol className="space-y-2.5 text-sm text-neutral-700 dark:text-neutral-300">
                    {archiveResult.xThread.map((tw, idx) => (
                      <li
                        key={idx}
                        className="p-3.5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 leading-relaxed"
                      >
                        <span className="font-semibold text-[#991B1B] dark:text-red-400 ml-1.5 tabular-nums">
                          {idx + 1}/{archiveResult.xThread.length}
                        </span>
                        {tw}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-sm">
                  <div className="p-4 border border-neutral-200 dark:border-neutral-800">
                    <h4 className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
                      ٣. سكريبت بودكاست الحقيقة (٤٥ ثانية)
                    </h4>
                    <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {archiveResult.podcastScript}
                    </p>
                  </div>
                  <div className="p-4 border border-neutral-200 dark:border-neutral-800">
                    <h4 className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
                      ٤. بطاقة «ماذا تغيّر منذ النشر؟»
                    </h4>
                    <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {archiveResult.thenVsNowCard}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <Archive className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  إعادة إحياء المواد الأرشيفية القيّمة
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  يحوّل الأرشيف الحي أي تقرير قديم إلى عنوان متجدد، سلسلة تغريدات، سكريبت بودكاست،
                  وبطاقة مقارنة زمنية.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
