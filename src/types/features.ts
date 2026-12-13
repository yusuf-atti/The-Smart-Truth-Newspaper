export type WorkspaceView =
  | 'frontpage'
  | 'editorial'
  | 'strategy'
  | 'reader';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ReaderProfile {
  enabled: boolean;
  preferredCategories: string[];
  preferredCities: string[];
  readingDepth: 'brief' | 'balanced' | 'deep';
  adaptiveLens: string;
  adaptiveActive: boolean;
}

export interface AudienceIdea {
  id: string;
  authorId?: string;
  authorName: string;
  city: string;
  title: string;
  details: string;
  createdAt: string;
  votes: number;
  isCloud?: boolean;
  aiTriage?: {
    recommendedSection: string;
    editorialAngle: string;
    priorityLabel: string;
    interviewQuestions: string[];
  };
}
