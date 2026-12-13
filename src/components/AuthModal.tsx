import { FormEvent, useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  LogIn,
  LogOut,
  Mail,
  SlidersHorizontal,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { CloudUserProfile } from '../lib/firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  cloudProfile: CloudUserProfile | null;
  authLoading: boolean;
  authError: string | null;
  savedCount: number;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfileDetails: (displayName: string, city: string) => Promise<void>;
  onOpenSaved: () => void;
  onOpenSubscribe: () => void;
  onOpenPersonalization: () => void;
}

const SAUDI_CITIES = [
  'الرياض',
  'جدة',
  'مكة المكرمة',
  'المدينة المنورة',
  'الدمام',
  'جازان',
  'أبها',
  'تبوك',
  'حائل',
  'القصيم',
  'الطائف',
  'نجران',
];

export function AuthModal({
  open,
  onClose,
  user,
  cloudProfile,
  authLoading,
  authError,
  savedCount,
  onSignInGoogle,
  onSignOut,
  onUpdateProfileDetails,
  onOpenSaved,
  onOpenSubscribe,
  onOpenPersonalization,
}: AuthModalProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (cloudProfile) {
      setDisplayName(cloudProfile.displayName);
      setCity(cloudProfile.city || '');
    } else if (user) {
      setDisplayName(user.displayName || '');
      setCity('');
    }
    setSaveSuccess(false);
    setLocalError(null);
  }, [cloudProfile, user, open]);

  if (!open) return null;

  const handleSaveIdentity = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setLocalError('يرجى إدخال الاسم الظاهر.');
      return;
    }
    setLocalError(null);
    setSaveSuccess(false);
    setSavingProfile(true);
    try {
      await onUpdateProfileDetails(displayName.trim(), city.trim());
      setSaveSuccess(true);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'تعذر حفظ بيانات الحساب حالياً.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={user ? 'حساب القارئ في صحيفة الحقيقة' : 'تسجيل الدخول وإنشاء حساب'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#141416] border border-neutral-200 dark:border-neutral-800 p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-neutral-200 dark:border-neutral-800">
          <div>
            <p className="text-xs font-medium text-[#991B1B] dark:text-red-400 mb-1">
              حسابات القراء · صحيفة الحقيقة الإلكترونية
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-neutral-950 dark:text-white">
              {user
                ? 'حسابي في الحقيقة'
                : authTab === 'login'
                  ? 'تسجيل الدخول'
                  : 'إنشاء حساب قارئ جديد'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الحساب"
            className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {!user ? (
          /* Signed-out View: Login / Register Tabs + One-Click Google Sign-In */
          <div className="mt-5 space-y-6">
            <div
              role="tablist"
              aria-label="نوع الدخول"
              className="grid grid-cols-2 border border-neutral-200 dark:border-neutral-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => setAuthTab('login')}
                className={`py-2.5 text-sm font-medium transition-colors ${
                  authTab === 'login'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'register'}
                onClick={() => setAuthTab('register')}
                className={`py-2.5 text-sm font-medium transition-colors border-r border-neutral-200 dark:border-neutral-800 ${
                  authTab === 'register'
                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-900'
                }`}
              >
                حساب جديد
              </button>
            </div>

            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              {authTab === 'login'
                ? 'سجّل دخولك عبر حساب Google للوصول الفوري إلى مقالاتك المحفوظة، وتفضيلات «أخبرني الحقيقة»، ومشاركاتك في الصحيفة من أي جهاز.'
                : 'أنشئ حساب قارئ مجاني بنقرة واحدة عبر حساب Google؛ سيتم تفعيل ملفك الشخصي فوراً دون الحاجة لتعبئة استمارات طويلة.'}
            </p>

            <ul className="space-y-2.5 text-xs text-neutral-700 dark:text-neutral-300 bg-[#F7F7F6] dark:bg-[#1B1B1E] p-4 border border-neutral-200 dark:border-neutral-800">
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#991B1B] dark:text-red-400 shrink-0" aria-hidden="true" />
                <span>مزامنة المقالات المحفوظة وتخصيص الصفحة الرئيسية عبر جميع أجهزتك.</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#991B1B] dark:text-red-400 shrink-0" aria-hidden="true" />
                <span>التعليق الموثّق على الأخبار والمقالات وإدارة تعليقاتك بحرية.</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-3.5 h-3.5 text-[#991B1B] dark:text-red-400 shrink-0" aria-hidden="true" />
                <span>اقتراح القصص والتصويت الموثّق في «صندوق الأفكار» وحفظ نشراتك البريدية.</span>
              </li>
            </ul>

            {authError && (
              <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={() => void onSignInGoogle()}
              disabled={authLoading}
              className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 transition-colors flex items-center justify-center gap-2.5 min-h-[46px] disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>
                {authLoading
                  ? 'جارٍ فتح نافذة تسجيل الدخول...'
                  : authTab === 'login'
                    ? 'المتابعة بحساب Google'
                    : 'إنشاء حساب عبر Google'}
              </span>
            </button>

            <p className="text-[11px] text-neutral-500 dark:text-neutral-400 text-center leading-relaxed">
              تُحفظ بيانات بريدك وتفضيلاتك بخصوصية تامة ولا تظهر للآخرين.
            </p>
          </div>
        ) : (
          /* Signed-in Account View */
          <div className="mt-5 space-y-6">
            <div className="flex items-center gap-4 p-4 bg-[#F7F7F6] dark:bg-[#1B1B1E] border border-neutral-200 dark:border-neutral-800">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={cloudProfile?.displayName || user.displayName || 'صورة القارئ'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-neutral-300 dark:border-neutral-700 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 flex items-center justify-center shrink-0">
                  <UserIcon className="w-5 h-5" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-editorial text-xl font-bold text-neutral-950 dark:text-white truncate">
                  {cloudProfile?.displayName || user.displayName || 'قارئ الحقيقة'}
                </div>
                <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate" dir="ltr">
                  {user.email}
                </div>
              </div>
            </div>

            {/* Quick synced shortcuts */}
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSaved();
                }}
                className="p-3 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-950 dark:hover:border-neutral-300 transition-colors"
              >
                <Bookmark className="w-4 h-4 mx-auto text-[#991B1B] dark:text-red-400 mb-1" aria-hidden="true" />
                <div className="text-xs font-semibold text-neutral-950 dark:text-white tabular-nums">
                  {savedCount} محفوظ
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPersonalization();
                }}
                className="p-3 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-950 dark:hover:border-neutral-300 transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 mx-auto text-[#991B1B] dark:text-red-400 mb-1" aria-hidden="true" />
                <div className="text-xs font-semibold text-neutral-950 dark:text-white">
                  أخبرني الحقيقة
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSubscribe();
                }}
                className="p-3 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-950 dark:hover:border-neutral-300 transition-colors"
              >
                <Mail className="w-4 h-4 mx-auto text-[#991B1B] dark:text-red-400 mb-1" aria-hidden="true" />
                <div className="text-xs font-semibold text-neutral-950 dark:text-white tabular-nums">
                  {cloudProfile?.newsletterDigests.length ?? 0} نشرات
                </div>
              </button>
            </div>

            {/* Edit Reader Profile Form */}
            <form onSubmit={(e) => void handleSaveIdentity(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="account-display-name"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  الاسم الظاهر في التعليقات وصندوق الأفكار
                </label>
                <input
                  id="account-display-name"
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0E0E0F] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="account-city"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  مدينتك (اختياري)
                </label>
                <select
                  id="account-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0E0E0F] border border-neutral-300 dark:border-neutral-700 text-neutral-950 dark:text-white focus:border-neutral-950 dark:focus:border-neutral-300 focus:outline-none"
                >
                  <option value="">اختر المدينة</option>
                  {SAUDI_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {localError && (
                <p role="alert" className="text-xs text-[#991B1B] dark:text-red-400">
                  {localError}
                </p>
              )}
              {saveSuccess && (
                <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تم تحديث بيانات حسابك ومزامنتها.</span>
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-[#991B1B] dark:hover:text-red-400 border border-neutral-300 dark:border-neutral-700 transition-colors min-h-[40px]"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 text-sm font-medium text-white bg-neutral-950 hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-200 transition-colors min-h-[40px] disabled:opacity-60"
                >
                  {savingProfile ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
