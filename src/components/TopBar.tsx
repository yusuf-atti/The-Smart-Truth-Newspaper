import { CategoryId } from '../types/news';
import { WorkspaceView } from '../types/features';

interface TopBarProps {
  workspaceView: WorkspaceView;
  activeCategory: CategoryId;
  onSelectWorkspace: (view: WorkspaceView) => void;
  onSelectCategory: (category: CategoryId) => void;
  onGoHome: () => void;
  onOpenSubscribe: () => void;
}

export function TopBar({
  workspaceView,
  activeCategory,
  onSelectWorkspace,
  onSelectCategory,
  onGoHome,
  onOpenSubscribe,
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

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSubscribe}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#991B1B] hover:bg-[#7F1D1D] dark:bg-red-700 dark:hover:bg-red-600 rounded-sm transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            اشترك في النشرة
          </button>
        </div>
      </div>
    </header>
  );
}
