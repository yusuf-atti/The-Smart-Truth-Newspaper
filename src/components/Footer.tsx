import { ExternalLink } from 'lucide-react';
import { CategoryId } from '../types/news';
import { CATEGORIES, OFFICIAL_LINKS } from '../data/articles';

interface FooterProps {
  onSelectCategory: (category: CategoryId) => void;
  onOpenSubscribe: () => void;
  onOpenAbout: () => void;
}

export function Footer({
  onSelectCategory,
  onOpenSubscribe,
  onOpenAbout,
}: FooterProps) {
  return (
    <footer className="mt-16 border-t-2 border-neutral-950 dark:border-neutral-200 bg-[#F7F7F6] dark:bg-[#141416]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-neutral-200 dark:border-neutral-800">
          {/* Brand Colophon */}
          <div className="md:col-span-5">
            <div className="font-editorial text-3xl font-bold text-neutral-950 dark:text-white">
              صحيفة الحقيقة الإلكترونية
            </div>
            <p className="text-xs font-medium text-[#991B1B] dark:text-red-400 mt-1.5">
              {OFFICIAL_LINKS.slogan}
            </p>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-3 leading-relaxed max-w-md">
              منبر إعلامي سعودي مرخص يُعنى بنقل الأخبار المحلية والتقارير الميدانية والأحداث
              العربية والعالمية بمصداقية ومهنية، ومرتبط مباشرة بالموقع الرسمي للصحيفة.
            </p>
          </div>

          {/* Sections */}
          <div className="md:col-span-4">
            <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-4">
              أقسام الصحيفة
            </h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm text-neutral-600 dark:text-neutral-400">
              {CATEGORIES.slice(0, 10).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                  >
                    {cat.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Official Links & Institutional Actions */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold text-neutral-950 dark:text-white mb-4">
              الموقع الرسمي والتواصل
            </h3>
            <ul className="space-y-2.5 text-sm text-neutral-600 dark:text-neutral-400">
              <li>
                <a
                  href={OFFICIAL_LINKS.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  <span>الموقع الرسمي (alhqyq.com)</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_LINKS.mailbox}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  راسل صحيفة الحقيقة
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_LINKS.twitter}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  حساب الصحيفة على منصة X
                </a>
              </li>
              <li>
                <a
                  href={OFFICIAL_LINKS.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  بودكاست الحقيقة على يوتيوب
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenAbout}
                  className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  عن صحيفة الحقيقة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenSubscribe}
                  className="hover:text-[#991B1B] dark:hover:text-red-400 transition-colors"
                >
                  الاشتراك في النشرة البريدية
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
          <p>© ٢٠٢٦ صحيفة الحقيقة الإلكترونية. جميع الحقوق محفوظة.</p>
          <p dir="ltr">alhqyq.com</p>
        </div>
      </div>
    </footer>
  );
}
