import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Article, CategoryId, ReaderComment } from '../types/news';
import { AudienceIdea, ReaderProfile } from '../types/features';

let app: ReturnType<typeof initializeApp> | null = null;
let dbInstance: ReturnType<typeof getFirestore> | null = null;
let authInstance: ReturnType<typeof getAuth> | null = null;

try {
  if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) {
    app = initializeApp(firebaseConfig);
    dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
    authInstance = getAuth(app);
  }
} catch (error) {
  console.warn('Firebase initialization skipped in static environment:', error);
}

export const isFirebaseConfigured = Boolean(app && dbInstance && authInstance);
export const db = dbInstance as ReturnType<typeof getFirestore>;
export const auth = authInstance as ReturnType<typeof getAuth>;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Startup connection validation
async function testConnection() {
  if (!dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validation helpers synchronized verbatim with firebase-blueprint.json & firestore.rules
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeDocId(raw: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned.length > 0 && ID_REGEX.test(cleaned) ? cleaned : `id_${Date.now()}`;
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function clampStringList(arr: string[] | undefined, maxItems: number): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((s) => clampString(s, 60))
    .filter((s) => s.length > 0)
    .slice(0, maxItems);
}

function formatTimestampShort(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toLocaleDateString('ar-SA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'الآن';
}

// --- Auth Helpers ---

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutReader(): Promise<void> {
  await signOut(auth);
}

// --- User Profile ---

export interface CloudUserProfile {
  uid: string;
  displayName: string;
  email: string;
  city: string;
  preferredCategories: Exclude<CategoryId, 'all'>[];
  preferredCities: string[];
  readingDepth: 'brief' | 'balanced' | 'deep';
  adaptiveLens: string;
  adaptiveActive: boolean;
  personalizationEnabled: boolean;
  newsletterDigests: string[];
}

export async function ensureUserProfile(
  user: User,
  fallbackLocalProfile: ReaderProfile
): Promise<{ profile: CloudUserProfile; isNewUser: boolean }> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      return {
        isNewUser: false,
        profile: {
          uid: user.uid,
          displayName: clampString(d.displayName || user.displayName || 'قارئ الحقيقة', 80) || 'قارئ الحقيقة',
          email: clampString(d.email || user.email || '', 160),
          city: clampString(d.city || '', 40),
          preferredCategories: (Array.isArray(d.preferredCategories)
            ? d.preferredCategories
            : []) as Exclude<CategoryId, 'all'>[],
          preferredCities: Array.isArray(d.preferredCities) ? d.preferredCities : [],
          readingDepth:
            d.readingDepth === 'brief' || d.readingDepth === 'deep'
              ? d.readingDepth
              : 'balanced',
          adaptiveLens: clampString(
            d.adaptiveLens || fallbackLocalProfile.adaptiveLens,
            120
          ),
          adaptiveActive: Boolean(d.adaptiveActive),
          personalizationEnabled: Boolean(d.personalizationEnabled),
          newsletterDigests: Array.isArray(d.newsletterDigests) ? d.newsletterDigests : [],
        },
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const initial: CloudUserProfile = {
    uid: user.uid,
    displayName: clampString(user.displayName || user.email?.split('@')[0] || 'قارئ الحقيقة', 80) || 'قارئ الحقيقة',
    email: clampString(user.email || '', 160),
    city: '',
    preferredCategories: clampStringList(
      fallbackLocalProfile.preferredCategories,
      12
    ) as Exclude<CategoryId, 'all'>[],
    preferredCities: clampStringList(fallbackLocalProfile.preferredCities, 12),
    readingDepth: fallbackLocalProfile.readingDepth,
    adaptiveLens: clampString(fallbackLocalProfile.adaptiveLens, 120),
    adaptiveActive: Boolean(fallbackLocalProfile.adaptiveActive),
    personalizationEnabled: Boolean(fallbackLocalProfile.enabled),
    newsletterDigests: [],
  };

  try {
    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { profile: initial, isNewUser: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserIdentity(
  uid: string,
  payload: { displayName: string; city: string; email: string }
): Promise<void> {
  const path = `users/${uid}`;
  const displayName = clampString(payload.displayName, 80);
  if (!displayName) throw new Error('يرجى إدخال اسم ظاهر صحيح.');
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName,
      city: clampString(payload.city, 40),
      email: clampString(payload.email, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserReaderPreferences(
  uid: string,
  profile: ReaderProfile
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredCategories: clampStringList(profile.preferredCategories, 12),
      preferredCities: clampStringList(profile.preferredCities, 12),
      readingDepth: profile.readingDepth,
      adaptiveLens: clampString(profile.adaptiveLens, 120),
      adaptiveActive: Boolean(profile.adaptiveActive),
      personalizationEnabled: Boolean(profile.enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserNewsletterDigests(
  uid: string,
  digests: string[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      newsletterDigests: clampStringList(digests, 5),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Saved Articles Subcollection ---

export async function loadSavedArticles(uid: string): Promise<Article[]> {
  const path = `users/${uid}/savedArticles`;
  try {
    const q = query(
      collection(db, 'users', uid, 'savedArticles'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const savedAtMs =
          data.savedAt instanceof Timestamp ? data.savedAt.toMillis() : 0;
        const article: Article & { _savedAtMs: number } = {
          id: String(data.articleId || d.id),
          numericId: Number(data.articleId) || 0,
          category: (data.category || 'local') as Exclude<CategoryId, 'all'>,
          categoryLabel: String(data.categoryLabel || 'أخبار محلية'),
          kicker: `صحيفة الحقيقة · ${data.categoryLabel || 'محفوظات'}`,
          title: String(data.title || ''),
          subtitle: String(data.subtitle || ''),
          author: {
            name: String(data.authorName || 'صحيفة الحقيقة'),
            role: String(data.categoryLabel || 'محرر'),
            city: 'صحيفة الحقيقة الإلكترونية',
            bio: 'مادة محفوظة في حساب القارئ عبر صحيفة الحقيقة الإلكترونية.',
          },
          publishedAt: String(data.timestampShort || ''),
          timestampShort: String(data.timestampShort || ''),
          readTimeMinutes: 3,
          views: Number(data.articleId) || 0,
          image: data.image ? String(data.image) : undefined,
          sourceUrl: data.sourceUrl ? String(data.sourceUrl) : undefined,
          keyPoints: [],
          body: [String(data.subtitle || '')],
          _savedAtMs: savedAtMs,
        };
        return article;
      })
      .sort((a, b) => b._savedAtMs - a._savedAtMs)
      .map(({ _savedAtMs: _ignored, ...article }) => article);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveArticleToCloud(uid: string, article: Article): Promise<void> {
  const safeArticleId = sanitizeDocId(article.id, 64);
  const path = `users/${uid}/savedArticles/${safeArticleId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'savedArticles', safeArticleId), {
      articleId: safeArticleId,
      ownerId: uid,
      title: clampString(article.title, 300) || 'خبر من صحيفة الحقيقة',
      subtitle: clampString(article.subtitle, 600),
      category: clampString(article.category, 32) || 'local',
      categoryLabel: clampString(article.categoryLabel, 60) || 'أخبار محلية',
      authorName: clampString(article.author.name, 100),
      timestampShort: clampString(article.timestampShort, 60),
      sourceUrl: clampString(article.sourceUrl, 300),
      image: clampString(article.image, 300),
      savedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeSavedArticleFromCloud(
  uid: string,
  articleId: string
): Promise<void> {
  const safeArticleId = sanitizeDocId(articleId, 64);
  const path = `users/${uid}/savedArticles/${safeArticleId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedArticles', safeArticleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Public Article Comments ---

export async function loadCommentsForArticle(articleId: string): Promise<ReaderComment[]> {
  const safeArticleId = sanitizeDocId(articleId, 64);
  const path = 'comments';
  try {
    const q = query(
      collection(db, 'comments'),
      where('articleId', '==', safeArticleId),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const createdMs =
          data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;
        return {
          id: d.id,
          articleId: String(data.articleId || safeArticleId),
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'قارئ الحقيقة'),
          content: String(data.content || ''),
          createdAt: formatTimestampShort(data.createdAt),
          _createdMs: createdMs,
        };
      })
      .sort((a, b) => b._createdMs - a._createdMs)
      .map(({ _createdMs: _ignored, ...comment }) => comment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function postArticleComment(
  uid: string,
  authorName: string,
  articleId: string,
  content: string
): Promise<ReaderComment> {
  const safeArticleId = sanitizeDocId(articleId, 64);
  const commentId = sanitizeDocId(`c_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 64);
  const path = `comments/${commentId}`;
  const cleanName = clampString(authorName, 80) || 'قارئ الحقيقة';
  const cleanContent = clampString(content, 1000);
  if (cleanContent.length < 2) {
    throw new Error('يرجى كتابة تعليق لا يقل عن حرفين.');
  }
  try {
    await setDoc(doc(db, 'comments', commentId), {
      articleId: safeArticleId,
      authorId: uid,
      authorName: cleanName,
      content: cleanContent,
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      articleId: safeArticleId,
      authorId: uid,
      authorName: cleanName,
      content: cleanContent,
      createdAt: 'الآن',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteArticleComment(commentId: string): Promise<void> {
  const safeId = sanitizeDocId(commentId, 128);
  const path = `comments/${safeId}`;
  try {
    await deleteDoc(doc(db, 'comments', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Smart Ideas Box (Public Ideas + Atomic Votes) ---

export async function loadPublicIdeas(): Promise<AudienceIdea[]> {
  const path = 'ideas';
  try {
    const q = query(
      collection(db, 'ideas'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || 'قارئ الحقيقة'),
          city: String(data.city || 'السعودية'),
          title: String(data.title || ''),
          details: String(data.details || ''),
          createdAt: formatTimestampShort(data.createdAt),
          votes: typeof data.votesCount === 'number' ? data.votesCount : 1,
          aiTriage: {
            recommendedSection: String(data.recommendedSection || 'أخبار محلية'),
            editorialAngle: String(data.editorialAngle || ''),
            priorityLabel: String(data.priorityLabel || 'أولوية متوسطة'),
            interviewQuestions: [],
          },
          isCloud: true,
        };
      })
      .sort((a, b) => b.votes - a.votes);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAudienceIdeaInCloud(
  uid: string,
  idea: AudienceIdea
): Promise<AudienceIdea> {
  const ideaId = sanitizeDocId(`idea_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 64);
  const path = `ideas/${ideaId}`;
  const cleanAuthor = clampString(idea.authorName, 80) || 'قارئ الحقيقة';
  const cleanCity = clampString(idea.city, 60) || 'الرياض';
  const cleanTitle = clampString(idea.title, 200);
  const cleanDetails = clampString(idea.details, 2000);

  if (cleanTitle.length < 5 || cleanDetails.length < 10) {
    throw new Error('يرجى إدخال عنوان وتفاصيل كافية للفكرة.');
  }

  try {
    await setDoc(doc(db, 'ideas', ideaId), {
      authorId: uid,
      authorName: cleanAuthor,
      city: cleanCity,
      title: cleanTitle,
      details: cleanDetails,
      recommendedSection: clampString(idea.aiTriage?.recommendedSection || 'أخبار محلية', 80),
      editorialAngle: clampString(idea.aiTriage?.editorialAngle || '', 500),
      priorityLabel: clampString(idea.aiTriage?.priorityLabel || 'أولوية متوسطة', 40),
      votesCount: 1,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    return {
      ...idea,
      id: ideaId,
      authorId: uid,
      isCloud: true,
      votes: 1,
      createdAt: 'الآن',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function upvoteAudienceIdeaAtomic(
  uid: string,
  ideaId: string
): Promise<'voted' | 'already_voted'> {
  const safeIdeaId = sanitizeDocId(ideaId, 128);
  const votePath = `ideas/${safeIdeaId}/votes/${uid}`;
  try {
    const existingVote = await getDoc(doc(db, 'ideas', safeIdeaId, 'votes', uid));
    if (existingVote.exists()) {
      return 'already_voted';
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, votePath);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'ideas', safeIdeaId, 'votes', uid), {
      voterId: uid,
      ideaId: safeIdeaId,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'ideas', safeIdeaId), {
      votesCount: increment(1),
    });
    await batch.commit();
    return 'voted';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `ideas/${safeIdeaId}`);
  }
}
