import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  Bookmark,
  BookmarkCheck,
  Check,
  ExternalLink,
  Loader2,
  LogIn,
  MessageSquare,
  Share2,
  Trash2,
} from 'lucide-react';
import { Article, FontScale, ReaderComment } from '../types/news';
import { GroundingSource } from '../types/features';
import { callNewsroomApi, fallbackSourceBot } from '../lib/aiClient';
import { EditorialImage } from './EditorialImage';

interface ArticleReaderProps {
  article: Article;
  isLoadingBody: boolean;
  relatedArticles: Article[];
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onBack: () => void;
  onOpenArticle: (id: string) => void;
  fontScale: FontScale;
  onChangeFontScale: (scale: FontScale) => void;
  comments: ReaderComment[];
  onAddComment: (articleId: string, authorName: string, content: string) => Promise<void> | void;
  onDeleteComment?: (commentId: string) => Promise<void> | void;
  currentUserId?: string;
  currentUserName?: string;
  onOpenAuth: () => void;
}

const FONT_SIZE_CLASS: Record<FontScale, string> = {
  sm: 'text-[1rem] leading-[1.85]',
  md: 'text-[1.125rem] leading-[1.9]',
  lg: 'text-[1.25rem] leading-[1.95]',
};

function isSafeAlhqyqUrl(url?: string): boolean {
  return Boolean(url && url.startsWith('https://alhqyq.com/'));
}

export function ArticleReader({
  article,
  isLoadingBody,
  relatedArticles,
  isSaved,
  onToggleSave,
  onBack,
  onOpenArticle,
  fontScale,
  onChangeFontScale,
  comments,
  onAddComment,
  onDeleteComment,
  currentUserId,
  currentUserName,
  onOpenAuth,
}: ArticleReaderProps) {
  const [readProgress, setReadProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [commentAuthor, setCommentAuthor] = useState(currentUserName ?? '');
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [sourceBotLoading, setSourceBotLoading] = useState(false);
  const [sourceBotError, setSourceBotError] = useState('');
  const [sourceBotResult, setSourceBotResult] = useState<{
    annotatedSummary: string;
    sources: GroundingSource[];
  } | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setSourceBotResult(null);
    setSourceBotError('');
  }, [article.id]);

  useEffect(() => {
    if (currentUserName) {
      setCommentAuthor(currentUserName);
    }
  }, [currentUserName]);

  const handleRunInlineSourceBot = async () => {
    setSourceBotLoading(true);
    setSourceBotError('');
    try {
      const data = await callNewsroomApi(
        '/api/ai/source-bot',
        {
          title: article.title,
          content: article.body.join('\n') || article.subtitle,
        },
        () => fallbackSourceBot(article.title)
      );
      setSourceBotResult(data);
    } catch (err) {
      setSourceBotError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setSourceBotLoading(false);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(0);
        return;
      }
      const ratio = Math.min(100, Math.max(0, (window.scrollY / docHeight) * 100));
      setReadProgress(ratio);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [article.id]);

  const handleCopyShare = async () => {
    try {
      const urlToCopy = isSafeAlhqyqUrl(article.sourceUrl)
        ? article.sourceUrl!
        : window.location.href;
      const shareText = `${article.title} — صحيفة الحقيقة الإلكترونية\n${urlToCopy}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onOpenAuth();
      return;
    }
    const cleanName = (commentAuthor || currentUserName || '').trim();
    const cleanBody = commentBody.trim();
    if (cleanName.length < 2) {
      setCommentError('يرجى كتابة اسمك (حرفان على الأقل).');
      return;
    }
    if (cleanBody.length < 5) {
      setCommentError('يرجى كتابة تعليق واضح ومفيد (٥ أحرف على الأقل).');
      return;
    }
    setCommentError('');
    setCommentSubmitting(true);
    try {
      await onAddComment(article.id, cleanName, cleanBody);
      setCommentBody('');
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : 'تعذر نشر التعليق حالياً.'
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  return (
    <div className="relative">
      {/* Thin Reading Depth Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed top-14 inset-x-0 h-[2px] bg-neutral-200/70 dark:bg-neutral-800 z-30"
      >
        <div
          className="h-full bg-[#991B1B] dark:bg-red-500 transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {/* Reading Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-8 border-b border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors min-h-[40px]"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى الصفحة الرئيسية</span>
          </button>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* Font Size Segmented Control */}
            <div
              role="group"
              aria-label="حجم خط القراءة"
              className="inline-flex items-center border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-[#141416] p-0.5"
            >
              {(
                [
                  { id: 'sm', label: 'صغير' },
                  { id: 'md', label: 'متوسط' },
                  { id: 'lg', label: 'كبير' },
                ] as { id: FontScale; label: string }[]
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeFontScale(option.id)}
                  aria-pressed={fontScale === option.id}
                  className={`px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    fontScale === option.id
                      ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onToggleSave(article.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950 dark:hover:border-neutral-400 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {isSaved ? (
                <>
                  <BookmarkCheck className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                  <span>محفوظ</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4" aria-hidden="true" />
                  <span>حفظ المقال</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyShare}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-neutral-950 dark:hover:border-neutral-400 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <span>تم نسخ الرابط</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>مشاركة</span>
                </>
              )}
            </button>

            {isSafeAlhqyqUrl(article.sourceUrl) && (
              <a
                href={article.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#991B1B] dark:text-red-400 border border-[#991B1B]/30 dark:border-red-500/30 hover:border-[#991B1B] dark:hover:border-red-400 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <span>المصدر alhqyq.com</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Asymmetric 70/30 Editorial Reading Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          {/* Main Narrative Column (8 cols) */}
          <div className="lg:col-span-8">
            <header className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-3 tabular-nums">
                <span className="font-semibold text-[#991B1B] dark:text-red-400">
                  {article.categoryLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{article.kicker}</span>
                <span aria-hidden="true">·</span>
                <span>{article.readTimeMinutes} دقائق قراءة</span>
                {article.viewsLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{article.viewsLabel} قراءة</span>
                  </>
                )}
              </div>

              <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-neutral-950 dark:text-white leading-[1.26]">
                {article.title}
              </h1>

              {article.subtitle && article.subtitle !== article.title && (
                <p className="text-lg sm:text-xl text-neutral-600 dark:text-neutral-300 mt-4 leading-relaxed">
                  {article.subtitle}
                </p>
              )}

              <div className="mt-6 py-4 border-y border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600 dark:text-neutral-400 tabular-nums">
                <div>
                  <span className="font-semibold text-neutral-950 dark:text-white">
                    {article.author.name}
                  </span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>{article.author.role}</span>
                </div>
                <div>{article.publishedAt}</div>
              </div>
            </header>

            {article.image && (
              <figure className="mt-8">
                <EditorialImage
                  src={article.image}
                  alt={article.title}
                  aspectClass="aspect-[16/9]"
                  priority
                />
                {(article.imageCaption || article.imageCredit) && (
                  <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                    <span className="font-editorial text-sm">
                      {article.imageCaption ?? article.title}
                    </span>
                    {article.imageCredit && (
                      <span className="shrink-0">{article.imageCredit}</span>
                    )}
                  </figcaption>
                )}
              </figure>
            )}

            {/* Long-Form Reading Column */}
            {isLoadingBody ? (
              <div className="mt-8 max-w-2xl space-y-4 animate-pulse" aria-busy="true">
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-full" />
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-11/12" />
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-10/12" />
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-full mt-6" />
                <div className="h-4 bg-neutral-200 dark:bg-neutral-800 w-9/12" />
              </div>
            ) : (
              <div
                className={`mt-8 max-w-2xl space-y-6 text-neutral-800 dark:text-neutral-200 ${FONT_SIZE_CLASS[fontScale]}`}
              >
                {article.body.map((paragraph, idx) => (
                  <div key={idx} className="space-y-6">
                    <p>{paragraph}</p>
                    {idx === 1 && article.pullQuote && (
                      <blockquote className="my-8 py-6 border-y border-neutral-300 dark:border-neutral-700 text-center">
                        <p className="font-editorial italic text-2xl sm:text-[1.7rem] text-neutral-950 dark:text-white leading-relaxed">
                          {article.pullQuote}
                        </p>
                      </blockquote>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Reader Comments Section */}
            <section
              aria-label="آراء القراء"
              className="mt-14 pt-8 border-t-2 border-neutral-950 dark:border-neutral-200 max-w-2xl"
            >
              <div className="flex items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
                  <h2 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
                    آراء القراء
                  </h2>
                </div>
                <span className="text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                  {comments.length} {comments.length === 1 ? 'تعليق' : 'تعليقات'}
                </span>
              </div>

              {currentUserId ? (
                <form
                  onSubmit={(e) => void handleCommentSubmit(e)}
                  className="space-y-4 pb-8 border-b border-neutral-200 dark:border-neutral-800"
                >
                  <div>
                    <label
                      htmlFor="comment-name"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      الاسم الظاهر
                    </label>
                    <input
                      id="comment-name"
                      type="text"
                      maxLength={80}
                      value={commentAuthor}
                      onChange={(e) => setCommentAuthor(e.target.value)}
                      placeholder="اكتب اسمك الكامل"
                      className="w-full sm:max-w-sm px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comment-content"
                      className="block text-xs font-medium text-neutral-700 dark:text-neutral-300 mb-1.5"
                    >
                      شاركنا رأيك في الخبر
                    </label>
                    <textarea
                      id="comment-content"
                      rows={3}
                      maxLength={1000}
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="اكتب تعليقاً موضوعياً يحترم آداب الحوار..."
                      className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-[#141416] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none"
                    />
                  </div>
                  {commentError && (
                    <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                      {commentError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={commentSubmitting}
                    className="px-5 py-2.5 text-xs sm:text-sm font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors min-h-[40px] disabled:opacity-60"
                  >
                    {commentSubmitting ? 'جارٍ النشر...' : 'نشر التعليق'}
                  </button>
                </form>
              ) : (
                <div className="p-5 mb-2 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-sm text-neutral-700 dark:text-neutral-300">
                    سجّل دخولك أو أنشئ حساب قارئ بنقرة واحدة للمشاركة في التعليقات على هذا الخبر.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>دخول / تسجيل</span>
                  </button>
                </div>
              )}

              {comments.length === 0 ? (
                <p className="py-6 text-sm text-neutral-500 dark:text-neutral-400">
                  كن أول من يعلق على هذا الموضوع.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {comments.map((c) => (
                    <li key={c.id} className="py-5">
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <span className="font-semibold text-neutral-950 dark:text-white">
                          {c.authorName}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
                            {c.createdAt}
                          </span>
                          {currentUserId && c.authorId === currentUserId && onDeleteComment && (
                            <button
                              type="button"
                              onClick={() => void onDeleteComment(c.id)}
                              aria-label="حذف التعليق"
                              className="text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        {c.content}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Margin Side Rail (4 cols) */}
          <aside className="lg:col-span-4 space-y-10 lg:border-r lg:border-neutral-200 lg:dark:border-neutral-800 lg:pr-8">
            {/* Inline Source Bot (روبوت المصادر) */}
            <section
              aria-label="روبوت المصادر والمراجع التلقائية"
              className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-neutral-200 dark:border-neutral-800">
                <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                  روبوت المصادر
                </h2>
                <BookMarked className="w-4 h-4 text-[#991B1B] dark:text-red-400" aria-hidden="true" />
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                إدراج المراجع الرسمية والجهات الموثّقة المرتبطة بوقائع هذا الخبر تلقائياً.
              </p>
              <button
                type="button"
                onClick={handleRunInlineSourceBot}
                disabled={sourceBotLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors min-h-[38px] disabled:opacity-60"
              >
                {sourceBotLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{sourceBotLoading ? 'جارٍ استخراج المراجع...' : 'إدراج المراجع تلقائياً'}</span>
              </button>
              {sourceBotError && (
                <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                  {sourceBotError}
                </p>
              )}
              {sourceBotResult && (
                <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 space-y-3 text-xs">
                  <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                    {sourceBotResult.annotatedSummary}
                  </p>
                  {sourceBotResult.sources.length > 0 && (
                    <ol className="space-y-1.5">
                      {sourceBotResult.sources.map((src, idx) =>
                        src.uri.startsWith('http://') || src.uri.startsWith('https://') ? (
                          <li key={idx}>
                            <a
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#991B1B] dark:text-red-400 hover:underline"
                            >
                              <span>[{idx + 1}] {src.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          </li>
                        ) : null
                      )}
                    </ol>
                  )}
                </div>
              )}
            </section>

            {/* Key Points if available */}
            {article.keyPoints.length > 0 && (
              <section
                aria-label="نقاط رئيسية في التقرير"
                className="p-5 bg-[#F7F7F6] dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800"
              >
                <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 border-b border-neutral-200 dark:border-neutral-800">
                  أبرز ما جاء في التقرير
                </h2>
                <ul className="mt-4 space-y-3.5 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {article.keyPoints.map((point, index) => (
                    <li key={index} className="flex items-start gap-2.5">
                      <span className="font-editorial text-base font-bold text-[#991B1B] dark:text-red-400 tabular-nums shrink-0">
                        {index + 1}.
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Source Attribution & Author Card */}
            <section
              aria-label="المصدر والتحرير"
              className="pb-8 border-b border-neutral-200 dark:border-neutral-800"
            >
              <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2">
                التحرير والمصدر
              </div>
              <h3 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white">
                {article.author.name}
              </h3>
              <div className="text-xs text-[#991B1B] dark:text-red-400 mt-0.5">
                {article.author.role} · {article.author.city}
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed">
                {article.author.bio}
              </p>
              {isSafeAlhqyqUrl(article.sourceUrl) && (
                <a
                  href={article.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-950 dark:text-white hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  <span>قراءة النسخة الأصلية على alhqyq.com</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </section>

            {/* Related Stories */}
            <section aria-label="موضوعات ذات صلة">
              <h2 className="font-editorial text-xl font-bold text-neutral-950 dark:text-white pb-3 border-b border-neutral-950 dark:border-neutral-200 mb-2">
                موضوعات ذات صلة
              </h2>
              <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {relatedArticles.map((rel) => (
                  <li key={rel.id} className="py-4">
                    <button
                      type="button"
                      onClick={() => onOpenArticle(rel.id)}
                      className="text-right block w-full group"
                    >
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mb-1 tabular-nums">
                        <span className="font-semibold text-[#991B1B] dark:text-red-400">
                          {rel.categoryLabel}
                        </span>{' '}
                        · {rel.timestampShort}
                      </div>
                      <h3 className="font-editorial text-lg font-bold text-neutral-950 dark:text-neutral-100 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                        {rel.title}
                      </h3>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </article>
    </div>
  );
}
