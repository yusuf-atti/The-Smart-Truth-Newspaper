export type CategoryId =
  | 'all'
  | 'local'
  | 'royal'
  | 'reports'
  | 'economy'
  | 'tech'
  | 'culture'
  | 'sports'
  | 'opinion'
  | 'society'
  | 'health'
  | 'tourism';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  sourceSectionId?: string;
}

export interface Author {
  name: string;
  role: string;
  city: string;
  bio: string;
}

export interface Article {
  id: string;
  numericId?: number;
  category: Exclude<CategoryId, 'all'>;
  categoryLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  author: Author;
  publishedAt: string;
  timestampShort: string;
  readTimeMinutes: number;
  views: number;
  viewsLabel?: string;
  image?: string;
  imageCaption?: string;
  imageCredit?: string;
  sourceUrl?: string;
  isLive?: boolean;
  isLead?: boolean;
  isFeature?: boolean;
  isInvestigation?: boolean;
  pullQuote?: string;
  keyPoints: string[];
  body: string[];
}

export interface BreakingItem {
  id: string;
  time: string;
  text: string;
  articleId: string;
}

export interface ReaderComment {
  id: string;
  articleId: string;
  authorId?: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export type FontScale = 'sm' | 'md' | 'lg';
