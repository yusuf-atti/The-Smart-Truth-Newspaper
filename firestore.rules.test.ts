/**
 * Security Rules Specification Verification Suite (Dirty Dozen)
 * Run against Firebase Emulator Suite when testing Firestore rules locally.
 * Validates all 12 adversarial payloads defined in security_spec.md return PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'User Directory Scraping',
    operation: 'list',
    path: '/users',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', displayName: 'Test', email: 'test@example.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection (Privilege Escalation)',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      uid: 'userA',
      displayName: 'Attacker',
      email: 'a@example.com',
      city: 'الرياض',
      preferredCategories: [],
      preferredCities: [],
      readingDepth: 'balanced',
      adaptiveLens: 'عام',
      adaptiveActive: false,
      personalizationEnabled: false,
      newsletterDigests: [],
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Comment',
    operation: 'create',
    path: '/comments/c_spoof_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      articleId: '29242',
      authorId: 'userB',
      authorName: 'Impersonator',
      content: 'Spoofed comment',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/comments/c_time_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      articleId: '29242',
      authorId: 'userA',
      authorName: 'User A',
      content: 'Backdated comment',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/users/orphanUser/savedArticles/29242',
    auth: { uid: 'orphanUser', email_verified: true },
    payload: {
      articleId: '29242',
      ownerId: 'orphanUser',
      title: 'خبر تجريبي',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning',
    operation: 'create',
    path: '/comments/' + 'x'.repeat(200),
    auth: { uid: 'userA', email_verified: true },
    payload: {
      articleId: '29242',
      authorId: 'userA',
      authorName: 'User A',
      content: 'Oversized doc ID',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Array Overflow (Denial of Wallet)',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      preferredCategories: Array.from({ length: 15 }, (_, i) => `cat_${i}`),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable Field Tampering',
    operation: 'update',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      uid: 'userB',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Non-Atomic Vote Inflation',
    operation: 'update',
    path: '/ideas/idea_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      votesCount: 999,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Unauthorized Comment Deletion',
    operation: 'delete',
    path: '/comments/c_by_userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
