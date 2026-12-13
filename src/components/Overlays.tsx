import { FormEvent, useEffect, useState } from 'react';
import { Bookmark, Check, Trash2, X } from 'lucide-react';
import { Article } from '../types/news';

interface SavedDrawerProps {
  open: boolean;
  onClose: () => void;
  savedArticles: Article[];
  onOpenArticle: (id: string) => void;
  onToggleSave: (id: string) => void;
}

export function SavedDrawer({
  open,
  onClose,
  savedArticles,
  onOpenArticle,
  onToggleSave,
}: SavedDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="المقالات المحفوظة"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#141416] h-full flex flex-col border-r border-neutral-200 dark:border-neutral-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
              المحفوظات للقراءة لاحقاً
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 tabular-nums">
              {savedArticles.length === 0
                ? 'لا توجد مقالات محفوظة بعد'
                : `${savedArticles.length} ${savedArticles.length === 1 ? 'مقال محفوظ' : 'مقالات محفوظة'}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق المحفوظات"
            className="p-2 text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-sm transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {savedArticles.length === 0 ? (
            <div className="py-16 text-center">
              <Bookmark className="w-8 h-8 text-neutral-300 dark:text-neutral-700 mx-auto mb-3" aria-hidden="true" />
              <p className="font-editorial text-lg text-neutral-800 dark:text-neutral-200">
                قائمة القراءة فارغة حالياً
              </p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2 max-w-xs mx-auto leading-relaxed">
                يمكنك حفظ أي تقرير أو مقال رأي بالضغط على زر الحفظ للعودة إليه في أي وقت.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {savedArticles.map((article) => (
                <li key={article.id} className="py-4 flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenArticle(article.id);
                      onClose();
                    }}
                    className="text-right flex-1 group"
                  >
                    <div className="text-xs text-[#991B1B] dark:text-red-400 font-medium mb-1">
                      {article.categoryLabel} · {article.readTimeMinutes} دقائق قراءة
                    </div>
                    <h3 className="font-editorial text-lg font-bold text-neutral-950 dark:text-neutral-100 group-hover:text-[#991B1B] dark:group-hover:text-red-400 transition-colors leading-snug">
                      {article.title}
                    </h3>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5">
                      {article.author.name} · {article.timestampShort}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSave(article.id)}
                    aria-label={`إزالة ${article.title} من المحفوظات`}
                    className="p-2 text-neutral-400 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors shrink-0 min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

interface SubscribeModalProps {
  open: boolean;
  onClose: () => void;
  defaultEmail?: string;
  initialDigests?: string[];
  onSaveDigests?: (digests: string[]) => Promise<void> | void;
}

const DIGEST_OPTIONS = [
  { id: 'morning', label: 'النشرة الصباحية اليومية', desc: 'أهم أخبار اليوم وتحليلاتها كل صباح الساعة ٧:٠٠' },
  { id: 'economy', label: 'موجز الأسواق والاقتصاد', desc: 'قراءة مسائية لأسواق الطاقة والمصارف والتجارة' },
  { id: 'investigations', label: 'حصاد التحقيقات الأسبوعي', desc: 'أعمق الملفات الاستقصائية ومقالات الرأي كل جمعة' },
];

export function SubscribeModal({
  open,
  onClose,
  defaultEmail,
  initialDigests,
  onSaveDigests,
}: SubscribeModalProps) {
  const [email, setEmail] = useState(defaultEmail ?? '');
  const [selectedDigests, setSelectedDigests] = useState<string[]>(
    initialDigests && initialDigests.length > 0 ? initialDigests : ['morning']
  );
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      if (defaultEmail) setEmail(defaultEmail);
      if (initialDigests && initialDigests.length > 0) {
        setSelectedDigests(initialDigests);
      }
    }
  }, [open, defaultEmail, initialDigests]);

  if (!open) return null;

  const toggleDigest = (id: string) => {
    setSelectedDigests((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
      setError('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }
    if (selectedDigests.length === 0) {
      setError('يرجى اختيار نشرة واحدة على الأقل.');
      return;
    }
    setError('');
    try {
      await onSaveDigests?.(selectedDigests);
      setSubmitted(true);
    } catch {
      setError('تعذر حفظ اشتراك النشرة حالياً، يرجى المحاولة مجدداً.');
    }
  };

  const handleResetAndClose = () => {
    setSubmitted(false);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="الاشتراك في نشرة صحيفة الحقيقة"
      onClick={handleResetAndClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <p className="text-xs font-medium text-[#991B1B] dark:text-red-400 mb-1">
              النشرات البريدية · صحيفة الحقيقة
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
              ابدأ يومك بقراءة موثوقة
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="إغلاق نافذة الاشتراك"
            className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center">
            <div className="w-11 h-11 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center mx-auto mb-4">
              <Check className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="font-editorial text-2xl font-bold text-neutral-950 dark:text-white">
              تم تأكيد اشتراكك بنجاح
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
              ستصلك إصداراتك المختارة من صحيفة الحقيقة الإلكترونية على البريد{' '}
              <span className="font-medium text-neutral-900 dark:text-neutral-200" dir="ltr">
                {email}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={handleResetAndClose}
              className="mt-6 px-6 py-2.5 text-sm font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors"
            >
              العودة إلى الصحيفة
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <fieldset className="space-y-2.5">
              <legend className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                اختر النشرات التي تهمك
              </legend>
              {DIGEST_OPTIONS.map((opt) => {
                const checked = selectedDigests.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-colors ${
                      checked
                        ? 'border-neutral-950 dark:border-neutral-200 bg-neutral-50 dark:bg-neutral-900/60'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDigest(opt.id)}
                      className="mt-1 accent-[#991B1B]"
                    />
                    <div>
                      <div className="text-sm font-semibold text-neutral-950 dark:text-neutral-100">
                        {opt.label}
                      </div>
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </fieldset>

            <div>
              <label
                htmlFor="newsletter-email"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                البريد الإلكتروني
              </label>
              <input
                id="newsletter-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0E0E0F] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none text-left"
              />
              {error && (
                <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400 mt-1.5">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-xs text-neutral-500 dark:text-neutral-400">
                مجانية بالكامل ويمكنك إلغاء الاشتراك في أي وقت.
              </span>
              <button
                type="submit"
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
              >
                تأكيد الاشتراك
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export function AboutModal({ open, onClose }: AboutModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="عن صحيفة الحقيقة الإلكترونية"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <p className="text-xs font-medium text-[#991B1B] dark:text-red-400 mb-1">
              الميثاق التحريري وهيئة التحرير
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
              صحيفة الحقيقة الإلكترونية
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
          <p>
            «صحيفة الحقيقة الإلكترونية» (alhqyq.com) منبر إعلامي سعودي مرخص يرفع شعار «حيث تكون
            الحقيقة نكون»، ويُعنى بنقل الأخبار المحلية والأوامر الملكية والتقارير الميدانية والمقالات
            بمصداقية ومهنية على مدار الساعة.
          </p>
          <p>
            يعرض هذا التطبيق الأخبار والتقارير مباشرة من موقع الصحيفة الرسمي مع تجربة قراءة هادئة
            وسريعة تدعم البحث الفوري، حفظ المقالات، التحكم بحجم الخط، والوضع الليلي.
          </p>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 text-xs">
            <div>
              <dt className="text-neutral-500 dark:text-neutral-400">الموقع الرسمي</dt>
              <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5" dir="ltr">
                <a
                  href="https://alhqyq.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#991B1B] dark:text-red-400 hover:underline"
                >
                  https://alhqyq.com
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500 dark:text-neutral-400">منصة X الرسمية</dt>
              <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5" dir="ltr">
                <a
                  href="https://x.com/Al_hqyqa"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#991B1B] dark:text-red-400 hover:underline"
                >
                  @Al_hqyqa
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500 dark:text-neutral-400">قناة البودكاست</dt>
              <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5" dir="ltr">
                <a
                  href="https://www.youtube.com/@alhaqyqa_podcast"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#991B1B] dark:text-red-400 hover:underline"
                >
                  @alhaqyqa_podcast
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500 dark:text-neutral-400">مراسلة الصحيفة</dt>
              <dd className="font-semibold text-neutral-950 dark:text-white mt-0.5">
                <a
                  href="https://alhqyq.com/mailbox"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#991B1B] dark:text-red-400 hover:underline"
                >
                  نموذج التواصل المباشر
                </a>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
