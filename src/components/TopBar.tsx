import { LogIn, User as UserIcon } from 'lucide-react';
import { CategoryId } from '../types/news';
import { WorkspaceView } from '../types/features';

interface TopBarProps {
  workspaceView: WorkspaceView;
  activeCategory: CategoryId;
  onSelectWorkspace: (view: WorkspaceView) => void;
  onSelectCategory: (category: CategoryId) => void;
  onGoHome: () => void;
  authUser: { displayName: string; photoURL?: string | null } | null;
  onOpenAuth: () => void;
}

export function TopBar({
  workspaceView,
  activeCategory,
  onSelectWorkspace,
  onSelectCategory,
  onGoHome,
  authUser,
  onOpenAuth,
}: TopBarProps) {
  const navItems: {
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'home',
      label: 'الرئيسية',
      active: workspaceView === 'frontpage' && activeCategory === 'all',
      onClick: onGoHome,
    },
    {
      id: 'local',
      label: 'أخبار محلية',
      active: workspaceView === 'frontpage' && activeCategory === 'local',
      onClick: () => onSelectCategory('local'),
    },
    {
      id: 'editorial',
      label: 'الذكاء التحريري',
      active: workspaceView === 'editorial',
      onClick: () => onSelectWorkspace('editorial'),
    },
    {
      id: 'strategy',
      label: 'الاستراتيجية',
      active: workspaceView === 'strategy',
      onClick: () => onSelectWorkspace('strategy'),
    },
    {
      id: 'reader',
      label: 'تجربة القارئ',
      active: workspaceView === 'reader',
      onClick: () => onSelectWorkspace('reader'),
    },
  ];

  const shortName = authUser?.displayName.split(/\s+/)[0] || 'حسابي';

  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#0E0E0F]/95 backdrop-blur-sm border-b border-neutral-200 dark:border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={onGoHome}
          className="font-editorial text-2xl sm:text-[1.75rem] font-bold tracking-tight text-neutral-950 dark:text-[#F4F4F2] whitespace-nowrap shrink-0 leading-none py-1 hover:opacity-80 transition-opacity"
        >
          الحقيقة
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600 dark:text-neutral-300"
        >
          {navItems.map((link) => (
            <button
              key={link.id}
              type="button"
              onClick={link.onClick}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                link.active
                  ? 'text-neutral-950 dark:text-white font-semibold after:absolute after:inset-x-0 after:-bottom-[17px] after:h-[2px] after:bg-[#991B1B] dark:after:bg-red-500'
                  : 'hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: 1 primary action (Sign In / Account) */}
        <div className="flex items-center shrink-0">
          {authUser ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs sm:text-sm font-medium text-neutral-950 dark:text-white border border-neutral-300 dark:border-neutral-700 hover:border-neutral-950 dark:hover:border-neutral-300 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : (
                <UserIcon className="w-4 h-4 text-[#991B1B] dark:text-red-400 shrink-0" aria-hidden="true" />
              )}
              <span>{shortName}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>دخول / تسجيل</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
