import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crop,
  Download,
  ExternalLink,
  FileAudio,
  Image as ImageIcon,
  Loader2,
  Mic,
  PenTool,
  Radio,
  ShieldCheck,
  Square,
  Upload,
} from 'lucide-react';
import { Article } from '../types/news';
import { GroundingSource } from '../types/features';

interface EditorialSuiteProps {
  articles: Article[];
}

type EditorialToolId = 'ghost' | 'editor' | 'visual' | 'fact' | 'conference';

const TOOLS: { id: EditorialToolId; num: string; title: string; summary: string }[] = [
  {
    id: 'ghost',
    num: '٠١',
    title: 'المراسل الشبح',
    summary: 'رصد وتحرير الأخبار العاجلة آلياً مع توثيق المصادر المباشرة',
  },
  {
    id: 'editor',
    num: '٠٢',
    title: 'المحرر الذاتي',
    summary: 'تصحيح لغوي وتحسين سبك النصوص الصحافية واقتراح العناوين بضغطة زر',
  },
  {
    id: 'visual',
    num: '٠٣',
    title: 'الذكاء البصري',
    summary: 'تحليل الصور الصحافية وتصنيفها وتحديد القص التلقائي الذكي للنشر',
  },
  {
    id: 'fact',
    num: '٠٤',
    title: 'كاشف الحقيقة',
    summary: 'التحقق الفوري من صحة الأخبار والصور المتداولة عبر المصادر الموثوقة',
  },
  {
    id: 'conference',
    num: '٠٥',
    title: 'رفيق المؤتمرات',
    summary: 'تسجيل وتفريغ وتلخيص صوتي فوري للاجتماعات والمؤتمرات الصحافية',
  },
];

function fileToBase64(file: File): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('تعذر قراءة الملف.'));
        return;
      }
      resolve({
        base64: dataUrl.slice(commaIdx + 1),
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
      });
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف.'));
    reader.readAsDataURL(file);
  });
}

function isSafeExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function EditorialSuite({ articles }: EditorialSuiteProps) {
  const [activeTool, setActiveTool] = useState<EditorialToolId>('ghost');

  // 1. Ghost Reporter state
  const [ghostTopic, setGhostTopic] = useState('أحدث مشاريع التطوير والخدمات البلدية في المملكة');
  const [ghostBeat, setGhostBeat] = useState('أخبار محلية');
  const [ghostLoading, setGhostLoading] = useState(false);
  const [ghostError, setGhostError] = useState('');
  const [ghostResult, setGhostResult] = useState<{
    report: string;
    sources: GroundingSource[];
  } | null>(null);
  const [ghostCopied, setGhostCopied] = useState(false);

  // 2. Auto-Editor state
  const [editorDraft, setEditorDraft] = useState(
    'واصلت الامانة اليوم تنفيذ خططها الميدانيه لموسم الامطار حيث شارك عدد كبير من المهندسين والمراقبين بهدف تسريع الاستجابه للبلاغات وتسهيل حركة السير في الشوارع الرئيسية والانفاق.'
  );
  const [editorTone, setEditorTone] = useState('خبري رصين');
  const [editorLoading, setEditorLoading] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [editorResult, setEditorResult] = useState<{
    editedText: string;
    suggestedHeadlines: string[];
    corrections: { original: string; improved: string; reason: string }[];
    readabilitySummary: string;
  } | null>(null);
  const [editorCopied, setEditorCopied] = useState(false);

  // 3. Visual Intelligence state
  const [visualPreviewUrl, setVisualPreviewUrl] = useState<string>('');
  const [visualBase64, setVisualBase64] = useState<string>('');
  const [visualMime, setVisualMime] = useState<string>('');
  const [visualAlhqyqPath, setVisualAlhqyqPath] = useState<string>('');
  const [visualLoading, setVisualLoading] = useState(false);
  const [visualError, setVisualError] = useState('');
  const [visualResult, setVisualResult] = useState<{
    category: string;
    caption: string;
    altText: string;
    tags: string[];
    focalX: number;
    focalY: number;
    qualityAssessment: string;
    editorialRecommendation: string;
  } | null>(null);

  // 4. Fact-Checker state
  const [factClaim, setFactClaim] = useState('');
  const [factImagePreview, setFactImagePreview] = useState('');
  const [factImageBase64, setFactImageBase64] = useState('');
  const [factImageMime, setFactImageMime] = useState('');
  const [factLoading, setFactLoading] = useState(false);
  const [factError, setFactError] = useState('');
  const [factResult, setFactResult] = useState<{
    verdict: string;
    analysis: string;
    sources: GroundingSource[];
  } | null>(null);

  // 5. Conference Companion state
  const [meetingTitle, setMeetingTitle] = useState('المؤتمر الصحافي الدوري لمشاريع البنية التحتية');
  const [meetingTranscript, setMeetingTranscript] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<{
    base64: string;
    mimeType: string;
    label: string;
  } | null>(null);
  const [confLoading, setConfLoading] = useState(false);
  const [confError, setConfError] = useState('');
  const [confResult, setConfResult] = useState<{
    transcript: string;
    executiveSummary: string;
    keyDecisions: string[];
    notableQuotes: string[];
    pressReleaseTitle: string;
    pressReleaseBody: string;
  } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const articlesWithImages = articles.filter(
    (a) => a.image && a.image.startsWith('/api/image?path=')
  );

  // --- Handlers ---
  const handleRunGhost = async (e: FormEvent) => {
    e.preventDefault();
    setGhostLoading(true);
    setGhostError('');
    try {
      const res = await fetch('/api/ai/ghost-reporter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: ghostTopic, beat: ghostBeat }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تشغيل المراسل الشبح.');
      setGhostResult(data);
    } catch (err) {
      setGhostError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setGhostLoading(false);
    }
  };

  const handleRunEditor = async (e: FormEvent) => {
    e.preventDefault();
    setEditorLoading(true);
    setEditorError('');
    try {
      const res = await fetch('/api/ai/auto-editor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftText: editorDraft, tone: editorTone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تشغيل المحرر الذاتي.');
      setEditorResult(data);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setEditorLoading(false);
    }
  };

  const handleVisualFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setVisualError('يرجى اختيار صورة بحجم أقل من ٥ ميغابايت.');
      return;
    }
    try {
      const { base64, mimeType, dataUrl } = await fileToBase64(file);
      setVisualPreviewUrl(dataUrl);
      setVisualBase64(base64);
      setVisualMime(mimeType);
      setVisualAlhqyqPath('');
      setVisualError('');
      setVisualResult(null);
    } catch (err) {
      setVisualError(err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    }
  };

  const handlePickLivePhoto = (article: Article) => {
    if (!article.image) return;
    const parsed = new URL(article.image, window.location.origin);
    const imgPath = parsed.searchParams.get('path') || '';
    setVisualPreviewUrl(article.image);
    setVisualBase64('');
    setVisualMime('');
    setVisualAlhqyqPath(imgPath);
    setVisualError('');
    setVisualResult(null);
  };

  const handleAnalyzeVisual = async () => {
    if (!visualBase64 && !visualAlhqyqPath) {
      setVisualError('يرجى رفع صورة أو اختيار صورة من أخبار الصحيفة أولاً.');
      return;
    }
    setVisualLoading(true);
    setVisualError('');
    try {
      const res = await fetch('/api/ai/visual-intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          visualBase64
            ? { imageBase64: visualBase64, mimeType: visualMime }
            : { alhqyqImagePath: visualAlhqyqPath }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحليل الصورة.');
      setVisualResult(data);
    } catch (err) {
      setVisualError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setVisualLoading(false);
    }
  };

  const handleDownloadSmartCrop = (ratioW: number, ratioH: number, label: string) => {
    if (!visualPreviewUrl || !visualResult) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const targetAspect = ratioW / ratioH;
      const srcAspect = img.width / img.height;
      let cropW = img.width;
      let cropH = img.height;
      if (srcAspect > targetAspect) {
        cropW = img.height * targetAspect;
      } else {
        cropH = img.width / targetAspect;
      }
      const focusX = (Math.min(100, Math.max(0, visualResult.focalX)) / 100) * img.width;
      const focusY = (Math.min(100, Math.max(0, visualResult.focalY)) / 100) * img.height;
      const sx = Math.max(0, Math.min(img.width - cropW, focusX - cropW / 2));
      const sy = Math.max(0, Math.min(img.height - cropH, focusY - cropH / 2));

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(ratioW * 120);
      canvas.height = Math.round(ratioH * 120);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
      const link = document.createElement('a');
      link.download = `alhqyq-crop-${label}.jpg`;
      link.href = canvas.toDataURL('image/jpeg', 0.92);
      link.click();
    };
    img.src = visualPreviewUrl;
  };

  const handleFactFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFactError('حجم الصورة يجب ألا يتجاوز ٥ ميغابايت.');
      return;
    }
    try {
      const { base64, mimeType, dataUrl } = await fileToBase64(file);
      setFactImagePreview(dataUrl);
      setFactImageBase64(base64);
      setFactImageMime(mimeType);
      setFactError('');
    } catch {
      setFactError('تعذر قراءة الصورة.');
    }
  };

  const handleRunFactCheck = async (e: FormEvent) => {
    e.preventDefault();
    setFactLoading(true);
    setFactError('');
    try {
      const res = await fetch('/api/ai/fact-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          claim: factClaim,
          imageBase64: factImageBase64 || undefined,
          mimeType: factImageMime || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر التحقق من الخبر.');
      setFactResult(data);
    } catch (err) {
      setFactError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setFactLoading(false);
    }
  };

  const handleStartRecording = async () => {
    setConfError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const file = new File([blob], 'conference-recording.webm', {
          type: blob.type || 'audio/webm',
        });
        const { base64, mimeType } = await fileToBase64(file);
        setRecordedAudio({
          base64,
          mimeType,
          label: `تسجيل ميكروفون مباشر (${recordSeconds} ثانية)`,
        });
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setConfError('تعذر الوصول إلى الميكروفون. يمكنك رفع ملف صوتي أو لصق نص الاجتماع أدناه.');
    }
  };

  const handleStopRecording = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
  };

  const handleAudioUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setConfError('حجم الملف الصوتي يجب ألا يتجاوز ٨ ميغابايت.');
      return;
    }
    try {
      const { base64, mimeType } = await fileToBase64(file);
      setRecordedAudio({
        base64,
        mimeType: mimeType || 'audio/mpeg',
        label: file.name,
      });
      setConfError('');
    } catch {
      setConfError('تعذر قراءة الملف الصوتي.');
    }
  };

  const handleRunConference = async (e: FormEvent) => {
    e.preventDefault();
    setConfLoading(true);
    setConfError('');
    try {
      const res = await fetch('/api/ai/conference-companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          meetingTitle,
          audioBase64: recordedAudio?.base64,
          audioMimeType: recordedAudio?.mimeType,
          transcriptText: meetingTranscript,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تلخيص الاجتماع.');
      setConfResult(data);
    } catch (err) {
      setConfError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setConfLoading(false);
    }
  };

  const activeMeta = TOOLS.find((t) => t.id === activeTool)!;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Section Header */}
      <header className="pb-6 border-b-2 border-neutral-950 dark:border-neutral-200 mb-8">
        <p className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-2">
          القسم الأول · غرفة أخبار صحيفة الحقيقة الإلكترونية
        </p>
        <h1 className="font-editorial text-3xl sm:text-5xl font-bold text-neutral-950 dark:text-white">
          الذكاء التحريري
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 mt-2.5 max-w-3xl leading-relaxed">
          خمس أدوات تحريرية فورية لرصد الأخبار العاجلة، تدقيق النصوص، تحليل الصور الصحافية، التحقق
          من المصداقية، وتفريغ المؤتمرات الصوتية.
        </p>
      </header>

      {/* 5-Tool Segmented Navigation */}
      <div
        role="tablist"
        aria-label="أدوات قسم الذكاء التحريري"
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

      {/* Active Tool Header */}
      <div className="mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-800 flex items-baseline justify-between gap-4">
        <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
          {activeMeta.num}. {activeMeta.title}
        </h2>
        <span className="text-xs text-neutral-500 dark:text-neutral-400">
          {activeMeta.summary}
        </span>
      </div>

      {/* TOOL 1: المراسل الشبح */}
      {activeTool === 'ghost' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleRunGhost} className="lg:col-span-5 space-y-5">
            <div>
              <label
                htmlFor="ghost-beat"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                القسم التحريري
              </label>
              <select
                id="ghost-beat"
                value={ghostBeat}
                onChange={(e) => setGhostBeat(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              >
                <option value="أخبار محلية">أخبار محلية</option>
                <option value="تقارير الحقيقة">تقارير الحقيقة</option>
                <option value="الاقتصاد">الاقتصاد والأسواق</option>
                <option value="الرياضة">الرياضة السعودية والقارية</option>
                <option value="علوم وتقنية">علوم وتقنية</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ghost-topic"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                موضوع الرصد والخبر العاجل
              </label>
              <textarea
                id="ghost-topic"
                rows={4}
                value={ghostTopic}
                onChange={(e) => setGhostTopic(e.target.value)}
                placeholder="مثال: حالة الطقس في المناطق السعودية اليوم، أو نتائج دوري أبطال آسيا..."
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              {[
                'أحدث أخبار الطقس والأمطار في السعودية اليوم',
                'أبرز تطورات السوق المالية السعودية تاسي اليوم',
                'آخر أخبار الأندية السعودية في البطولات الآسيوية',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setGhostTopic(preset)}
                  className="px-3 py-1.5 border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950 dark:hover:border-neutral-400 transition-colors"
                >
                  {preset}
                </button>
              ))}
            </div>

            {ghostError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {ghostError}
              </p>
            )}

            <button
              type="submit"
              disabled={ghostLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {ghostLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Radio className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{ghostLoading ? 'جارٍ الرصد والتحرير...' : 'رصد وتحرير الخبر الآن'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {ghostResult ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                  <span className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                    مسودة خبر عاجل جاهزة للنشر · {ghostBeat}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(ghostResult.report);
                      setGhostCopied(true);
                      window.setTimeout(() => setGhostCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#991B1B]"
                  >
                    {ghostCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{ghostCopied ? 'تم النسخ' : 'نسخ النص'}</span>
                  </button>
                </div>

                <div className="whitespace-pre-line text-[1.05rem] leading-[1.9] text-neutral-800 dark:text-neutral-200">
                  {ghostResult.report}
                </div>

                {ghostResult.sources.length > 0 && (
                  <div className="pt-5 border-t border-neutral-200 dark:border-neutral-800">
                    <h3 className="text-xs font-semibold text-neutral-900 dark:text-white mb-3">
                      المصادر المرصودة مباشرة
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {ghostResult.sources.map((src, i) =>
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
                <Radio className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  المراسل الشبح جاهز للرصد الفوري
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto leading-relaxed">
                  أدخل موضوعاً أو اختر أحد المسارات السريعة ليقوم المراسل الشبح بالبحث المباشر وصياغة
                  خبر عاجل موثّق بالمصادر.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 2: المحرر الذاتي */}
      {activeTool === 'editor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleRunEditor} className="lg:col-span-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="editor-draft"
                className="text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                مسودة الخبر أو المقال
              </label>
              {articles.length > 0 && (
                <select
                  aria-label="تحميل نص خبر حالي من صحيفة الحقيقة"
                  defaultValue=""
                  onChange={(e) => {
                    const found = articles.find((a) => a.id === e.target.value);
                    if (found) {
                      setEditorDraft(`${found.title}\n\n${found.body.join('\n') || found.subtitle}`);
                    }
                  }}
                  className="text-xs px-2.5 py-1.5 bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 max-w-[230px]"
                >
                  <option value="">استيراد خبر من alhqyq.com...</option>
                  {articles.slice(0, 8).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title.slice(0, 48)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <textarea
              id="editor-draft"
              rows={7}
              value={editorDraft}
              onChange={(e) => setEditorDraft(e.target.value)}
              placeholder="الصق مسودة الخبر هنا للتدقيق اللغوي وإعادة السبك الصحافي..."
              className="w-full px-3.5 py-3 text-sm leading-relaxed bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
            />

            <div className="flex flex-wrap items-center gap-2">
              {['خبري رصين', 'عاجل ومكثف', 'تحليلي معمّق'].map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setEditorTone(tone)}
                  className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                    editorTone === tone
                      ? 'bg-neutral-950 text-white border-neutral-950 dark:bg-white dark:text-neutral-950'
                      : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>

            {editorError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {editorError}
              </p>
            )}

            <button
              type="submit"
              disabled={editorLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {editorLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <PenTool className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{editorLoading ? 'جارٍ التدقيق والتحسين...' : 'تصحيح وتحسين النص الآن'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {editorResult ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800">
                  <span className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                    النسخة المحرّرة والمدقّقة · {editorTone}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(editorResult.editedText);
                      setEditorCopied(true);
                      window.setTimeout(() => setEditorCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#991B1B]"
                  >
                    {editorCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{editorCopied ? 'تم النسخ' : 'نسخ النص المحرر'}</span>
                  </button>
                </div>

                <p className="text-[1.0625rem] leading-[1.9] text-neutral-900 dark:text-neutral-100 whitespace-pre-line">
                  {editorResult.editedText}
                </p>

                <div className="p-4 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800">
                  <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                    عناوين مقترحة للنشر
                  </h3>
                  <ul className="space-y-2">
                    {editorResult.suggestedHeadlines.map((h, i) => (
                      <li
                        key={i}
                        className="font-editorial text-lg font-bold text-neutral-900 dark:text-neutral-100"
                      >
                        {i + 1}. {h}
                      </li>
                    ))}
                  </ul>
                </div>

                {editorResult.corrections.length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                      سجل التصحيحات اللغوية والأسلوبية ({editorResult.corrections.length})
                    </h3>
                    <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800 text-xs">
                      {editorResult.corrections.map((c, idx) => (
                        <div key={idx} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <span className="text-neutral-500 line-through">{c.original}</span>
                          <span className="font-semibold text-neutral-950 dark:text-white">
                            {c.improved}
                          </span>
                          <span className="text-neutral-600 dark:text-neutral-400">{c.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  تقييم الجودة: {editorResult.readabilitySummary}
                </p>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <PenTool className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  تصحيح فوري وتحسين للسبك الصحافي
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  يعالج المحرر الذاتي الأخطاء الإملائية والنحوية ويعرض سجل التعديلات وثلاثة عناوين
                  احترافية مقترحة.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 3: الذكاء البصري */}
      {activeTool === 'visual' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                ارفع صورة صحافية من جهازك
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-6 border border-dashed border-neutral-400 dark:border-neutral-700 bg-[#F7F7F6] dark:bg-[#141416] cursor-pointer hover:border-neutral-950 dark:hover:border-neutral-400 transition-colors text-xs text-neutral-700 dark:text-neutral-300">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>اختر صورة (JPEG / PNG / WebP — حتى ٥ ميغابايت)</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleVisualFile}
                  className="sr-only"
                />
              </label>
            </div>

            {articlesWithImages.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                  أو اختر صورة من أحدث أخبار alhqyq.com
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {articlesWithImages.slice(0, 6).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => handlePickLivePhoto(a)}
                      className={`overflow-hidden border transition-opacity ${
                        visualPreviewUrl === a.image
                          ? 'border-[#991B1B] ring-1 ring-[#991B1B]'
                          : 'border-neutral-200 dark:border-neutral-800 opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={a.image}
                        alt={a.title}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {visualPreviewUrl && (
              <div className="border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-neutral-100 dark:bg-neutral-900">
                <img
                  src={visualPreviewUrl}
                  alt="الصورة المختارة للتحليل"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-64 object-contain"
                />
              </div>
            )}

            {visualError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {visualError}
              </p>
            )}

            <button
              type="button"
              onClick={handleAnalyzeVisual}
              disabled={visualLoading || !visualPreviewUrl}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-50"
            >
              {visualLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Crop className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{visualLoading ? 'جارٍ التحليل وتحديد القص...' : 'تحليل وقص وتصنيف الصورة'}</span>
            </button>
          </div>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {visualResult && visualPreviewUrl ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800 text-xs">
                  <div>
                    <span className="text-neutral-500 dark:text-neutral-400">التصنيف التلقائي</span>
                    <div className="font-editorial text-xl font-bold text-[#991B1B] dark:text-red-400 mt-0.5">
                      {visualResult.category}
                    </div>
                  </div>
                  <div>
                    <span className="text-neutral-500 dark:text-neutral-400">
                      نقطة التركيز البصري للقص
                    </span>
                    <div className="font-semibold text-neutral-950 dark:text-white mt-1 tabular-nums">
                      أفقي {Math.round(visualResult.focalX)}% · رأسي {Math.round(visualResult.focalY)}%
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <p className="font-semibold text-neutral-950 dark:text-white">
                    التعليق الصحافي المقترح:
                  </p>
                  <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    {visualResult.caption}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    الوصف البديل (Alt): {visualResult.altText}
                  </p>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-3">
                    معاينة القص التلقائي الذكي حسب قوالب النشر
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                      { w: 16, h: 9, label: '16-9', title: 'غلاف رئيسي (16:9)', aspect: 'aspect-[16/9]' },
                      { w: 4, h: 3, label: '4-3', title: 'بطاقة خبر (4:3)', aspect: 'aspect-[4/3]' },
                      { w: 1, h: 1, label: '1-1', title: 'منصات التواصل (1:1)', aspect: 'aspect-square' },
                    ].map((crop) => (
                      <div key={crop.label} className="space-y-2">
                        <div className={`overflow-hidden border border-neutral-200 dark:border-neutral-800 ${crop.aspect}`}>
                          <img
                            src={visualPreviewUrl}
                            alt={crop.title}
                            referrerPolicy="no-referrer"
                            style={{
                              objectPosition: `${visualResult.focalX}% ${visualResult.focalY}%`,
                            }}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-neutral-600 dark:text-neutral-400">{crop.title}</span>
                          <button
                            type="button"
                            onClick={() => handleDownloadSmartCrop(crop.w, crop.h, crop.label)}
                            className="inline-flex items-center gap-1 text-[#991B1B] dark:text-red-400 hover:underline"
                          >
                            <Download className="w-3 h-3" aria-hidden="true" />
                            <span>تنزيل</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400 space-y-1.5">
                  <div>
                    <strong className="text-neutral-900 dark:text-neutral-100">العناصر المكتشفة: </strong>
                    {visualResult.tags.join(' · ')}
                  </div>
                  <div>
                    <strong className="text-neutral-900 dark:text-neutral-100">تقييم الجودة: </strong>
                    {visualResult.qualityAssessment}
                  </div>
                  <div>
                    <strong className="text-neutral-900 dark:text-neutral-100">التوصية التحريرية: </strong>
                    {visualResult.editorialRecommendation}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <ImageIcon className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  تحليل بصري ذكي وقص تلقائي للصور الصحافية
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  ارفع صورة أو اختر إحدى صور أخبار الصحيفة لاستخراج التصنيف، التعليق الصحافي، وقص
                  الصورة تلقائياً بثلاثة مقاسات جاهزة للتنزيل.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 4: كاشف الحقيقة */}
      {activeTool === 'fact' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleRunFactCheck} className="lg:col-span-5 space-y-5">
            <div>
              <label
                htmlFor="fact-claim"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                الخبر أو الادعاء المتداول للتحقق منه
              </label>
              <textarea
                id="fact-claim"
                rows={4}
                value={factClaim}
                onChange={(e) => setFactClaim(e.target.value)}
                placeholder="الصق خبراً متداولاً أو تصريحاً للتحقق من صحته عبر المصادر الرسمية..."
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                إرفاق صورة للفحص (اختياري)
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-3.5 border border-dashed border-neutral-400 dark:border-neutral-700 bg-[#F7F7F6] dark:bg-[#141416] cursor-pointer text-xs text-neutral-700 dark:text-neutral-300">
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{factImagePreview ? 'تغيير الصورة المرفقة' : 'إرفاق صورة للتحقق من سياقها'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFactFile}
                  className="sr-only"
                />
              </label>
              {factImagePreview && (
                <img
                  src={factImagePreview}
                  alt="صورة قيد الفحص"
                  className="mt-3 max-h-40 border border-neutral-200 dark:border-neutral-800 object-contain"
                />
              )}
            </div>

            {factError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {factError}
              </p>
            )}

            <button
              type="submit"
              disabled={factLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {factLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{factLoading ? 'جارٍ الفحص عبر المصادر...' : 'تحقق من الحقيقة الآن'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {factResult ? (
              <div className="space-y-6">
                <div className="p-4 border border-neutral-300 dark:border-neutral-700 bg-[#F7F7F6] dark:bg-[#141416] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="w-5 h-5 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      نتيجة كاشف الحقيقة:
                    </span>
                    <span className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                      {factResult.verdict}
                    </span>
                  </div>
                </div>

                <div className="whitespace-pre-line text-[1.02rem] leading-[1.9] text-neutral-800 dark:text-neutral-200">
                  {factResult.analysis}
                </div>

                {factResult.sources.length > 0 && (
                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                      مراجع التحقق المباشر
                    </h3>
                    <ul className="space-y-2 text-xs">
                      {factResult.sources.map((src, i) =>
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
                <ShieldCheck className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  التحقق الصحافي الفوري من الأخبار والصور
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  يفحص «كاشف الحقيقة» الادعاءات والصور المرفقة بالاستناد إلى البحث المباشر ويعرض
                  الحكم التحريري والأدلة والروابط الموثّقة.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TOOL 5: رفيق المؤتمرات */}
      {activeTool === 'conference' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <form onSubmit={handleRunConference} className="lg:col-span-5 space-y-5">
            <div>
              <label
                htmlFor="meeting-title"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                عنوان المؤتمر أو الاجتماع
              </label>
              <input
                id="meeting-title"
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            <div className="p-4 border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] space-y-3">
              <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                التسجيل الصوتي المباشر أو رفع ملف صوتي
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 min-h-[40px]"
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>بدء التسجيل الصوتي</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] min-h-[40px] tabular-nums"
                  >
                    <Square className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إيقاف التسجيل ({recordSeconds} ث)</span>
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 cursor-pointer min-h-[40px]">
                  <FileAudio className="w-4 h-4" aria-hidden="true" />
                  <span>رفع ملف صوتي</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              {recordedAudio && (
                <div className="text-xs text-[#991B1B] dark:text-red-400 font-medium">
                  الملف الجاهز للتفريغ: {recordedAudio.label}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="meeting-notes"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                أو الصق مقتطفات ونص المؤتمر مباشرة
              </label>
              <textarea
                id="meeting-notes"
                rows={4}
                value={meetingTranscript}
                onChange={(e) => setMeetingTranscript(e.target.value)}
                placeholder="مثال: أعلن المتحدث الرسمي خلال المؤتمر عن بدء تنفيذ المرحلة الثانية من المشروع..."
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white"
              />
            </div>

            {confError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {confError}
              </p>
            )}

            <button
              type="submit"
              disabled={confLoading}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors min-h-[42px] disabled:opacity-60"
            >
              {confLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Mic className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{confLoading ? 'جارٍ التفريغ والتلخيص...' : 'تفريغ وتلخيص المؤتمر'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {confResult ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold text-[#991B1B] dark:text-red-400 mb-1.5">
                    الملخص التنفيذي
                  </h3>
                  <p className="text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                    {confResult.executiveSummary}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                  <div>
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                      أبرز القرارات والمخرجات
                    </h3>
                    <ul className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {confResult.keyDecisions.map((d, i) => (
                        <li key={i}>
                          {i + 1}. {d}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-2.5">
                      أبرز التصريحات المقتبسة
                    </h3>
                    <ul className="space-y-2 text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {confResult.notableQuotes.map((q, i) => (
                        <li key={i}>«{q}»</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-2">
                  <div className="text-xs font-semibold text-[#991B1B] dark:text-red-400">
                    مسودة خبر صحافي جاهزة للنشر
                  </div>
                  <h4 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
                    {confResult.pressReleaseTitle}
                  </h4>
                  <p className="text-sm leading-relaxed text-neutral-700 dark:text-neutral-300 whitespace-pre-line">
                    {confResult.pressReleaseBody}
                  </p>
                </div>

                {confResult.transcript && (
                  <details className="text-xs text-neutral-600 dark:text-neutral-400 border-t border-neutral-200 dark:border-neutral-800 pt-3">
                    <summary className="cursor-pointer font-semibold text-neutral-900 dark:text-neutral-200">
                      عرض النص المفرّغ كاملاً
                    </summary>
                    <p className="mt-2 leading-relaxed whitespace-pre-line">
                      {confResult.transcript}
                    </p>
                  </details>
                )}
              </div>
            ) : (
              <div className="py-16 text-center border border-neutral-200 dark:border-neutral-800 bg-[#F7F7F6] dark:bg-[#141416] px-6">
                <Mic className="w-7 h-7 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
                <p className="font-editorial text-xl text-neutral-900 dark:text-neutral-100">
                  رفيق المؤتمرات والتغطيات الصوتية
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 max-w-md mx-auto">
                  سجّل صوت المؤتمر مباشرة أو ارفع ملفاً صوتياً ليقوم النظام بالتفريغ الصوتي واستخراج
                  القرارات والتصريحات وصياغة خبر صحافي فوري.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
