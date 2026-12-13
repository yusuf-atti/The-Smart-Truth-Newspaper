import { useState } from 'react';
import { Newspaper } from 'lucide-react';

interface EditorialImageProps {
  src?: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
}

export function EditorialImage({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
  priority = false,
}: EditorialImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden bg-neutral-100 dark:bg-neutral-900 flex flex-col items-center justify-center p-6 text-center border border-neutral-200 dark:border-neutral-800 ${aspectClass} ${className}`}
      >
        <Newspaper className="w-7 h-7 text-neutral-400 dark:text-neutral-600 mb-2" aria-hidden="true" />
        <span className="font-editorial text-sm text-neutral-500 dark:text-neutral-400 max-w-xs line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-neutral-100 dark:bg-neutral-900 ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setHasError(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
      />
    </div>
  );
}
