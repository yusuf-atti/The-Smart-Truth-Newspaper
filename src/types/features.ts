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
  authorName: string;
  city: string;
  title: string;
  details: string;
  createdAt: string;
  votes: number;
  aiTriage?: {
    recommendedSection: string;
    editorialAngle: string;
    priorityLabel: string;
    interviewQuestions: string[];
  };
}
