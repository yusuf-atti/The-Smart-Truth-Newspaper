import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  runAdaptiveHeadlines,
  runAudioBrief,
  runAutoEditor,
  runConferenceCompanion,
  runFactCheck,
  runGhostReporter,
  runImpactMeter,
  runLivingArchive,
  runPredictiveRoom,
  runSmartIdeaTriage,
  runSourceBot,
  runVisualIntelligence,
  runWriterCoach,
} from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SOURCE_ORIGIN = 'https://alhqyq.com';
const PORT = Number(process.env.PORT) || 3000;

interface SectionConfig {
  category: string;
  sectionId: string;
  label: string;
}

const SECTION_MAP: Record<string, SectionConfig> = {
  local: { category: 'local', sectionId: '2', label: 'أخبار محلية' },
  royal: { category: 'royal', sectionId: '7', label: 'الأوامر الملكية' },
  reports: { category: 'reports', sectionId: '9', label: 'تقارير الحقيقة' },
  economy: { category: 'economy', sectionId: '6', label: 'الاقتصاد' },
  tech: { category: 'tech', sectionId: '26', label: 'علوم وتقنية' },
  culture: { category: 'culture', sectionId: '12', label: 'الثقافة' },
  sports: { category: 'sports', sectionId: '30', label: 'الرياضة' },
  opinion: { category: 'opinion', sectionId: '22', label: 'مقالات الحقيقة' },
  society: { category: 'society', sectionId: '17', label: 'اجتماعية' },
  health: { category: 'health', sectionId: '32', label: 'صحية' },
  tourism: { category: 'tourism', sectionId: '31', label: 'سياحة' },
};

const HOME_SECTIONS: string[] = [
  'local',
  'reports',
  'economy',
  'tech',
  'culture',
  'sports',
  'opinion',
  'royal',
];

export interface LiveArticleSummary {
  id: string;
  numericId: number;
  category: string;
  categoryLabel: string;
  kicker: string;
  title: string;
  subtitle: string;
  authorName: string;
  publishedAt: string;
  timestampShort: string;
  image?: string;
  sourceUrl: string;
  readTimeMinutes: number;
  viewsLabel?: string;
}

export interface LiveArticleDetail extends LiveArticleSummary {
  body: string[];
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const sectionCache = new Map<string, CacheEntry<LiveArticleSummary[]>>();
const articleCache = new Map<string, CacheEntry<LiveArticleDetail>>();

const SECTION_TTL_MS = 3 * 60 * 1000;
const ARTICLE_TTL_MS = 10 * 60 * 1000;

const SAFE_IMAGE_PATH_REGEX = /^\/contents\/[a-zA-Z0-9_/-]+\.(jpe?g|png|webp|gif)$/i;

function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&quot;': '"',
    '&#039;': "'",
    '&apos;': "'",
    '&lt;': '<',
    '&gt;': '>',
    '&laquo;': '«',
    '&raquo;': '»',
    '&ndash;': '–',
    '&mdash;': '—',
    '&hellip;': '…',
  };

  let text = input.replace(
    /&(?:nbsp|amp|quot|#039|apos|lt|gt|laquo|raquo|ndash|mdash|hellip);/gi,
    (match) => named[match.toLowerCase()] ?? match
  );

  text = text.replace(/&#(\d+);/g, (_, code) => {
    const num = Number(code);
    return Number.isFinite(num) && num > 0 && num < 0x10ffff
      ? String.fromCodePoint(num)
      : '';
  });

  text = text.replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
    const num = parseInt(hex, 16);
    return Number.isFinite(num) && num > 0 && num < 0x10ffff
      ? String.fromCodePoint(num)
      : '';
  });

  return text;
}

function stripTags(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function toProxiedImageUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  try {
    const parsed = new URL(rawUrl, SOURCE_ORIGIN);
    if (parsed.origin !== SOURCE_ORIGIN) return undefined;
    if (parsed.pathname.includes('..')) return undefined;
    if (!SAFE_IMAGE_PATH_REGEX.test(parsed.pathname)) return undefined;
    return `/api/image?path=${encodeURIComponent(parsed.pathname)}`;
  } catch {
    return undefined;
  }
}

async function fetchSourceHtml(pathname: string): Promise<string> {
  const url = `${SOURCE_ORIGIN}${pathname}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AlHaqiqaReader/1.0 (+https://alhqyq.com)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'ar,en;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`Source HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

function parseListPage(html: string, config: SectionConfig): LiveArticleSummary[] {
  const blocks = html.split('<div id="newstype"');
  const results: LiveArticleSummary[] = [];
  const seen = new Set<string>();

  for (let i = 1; i < blocks.length; i++) {
    const block = blocks[i];
    const idMatch = block.match(/https:\/\/alhqyq\.com\/news\/s\/(\d+)/);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (seen.has(id)) continue;
    seen.add(id);

    const imgMatch = block.match(
      /<img[^>]+src=['"]([^'"]+)['"][^>]*>/i
    );
    const altMatch = block.match(/<img[^>]+alt=['"]([^'"]+)['"]/i);
    const titleAttrMatch = block.match(/<img[^>]+title=['"]([^'"]+)['"]/i);
    const h4Match = block.match(/<h4[^>]*>([\s\S]*?)<\/h4>/i);

    const rawTitle =
      (altMatch && altMatch[1]) ||
      (titleAttrMatch && titleAttrMatch[1]) ||
      (h4Match && stripTags(h4Match[1])) ||
      '';
    const title = decodeHtmlEntities(rawTitle).replace(/\s+/g, ' ').trim();
    if (!title) continue;

    const descMatch = block.match(
      /<p[^>]*itemprop=["']description["'][^>]*>([\s\S]*?)<\/p>/i
    );
    const subtitle = descMatch ? stripTags(descMatch[1]) : '';

    const dateMatch = block.match(
      /<meta[^>]+itemprop=["']datePublished["'][^>]+content=["']([^"']+)["']/i
    );
    const dateStr = dateMatch ? dateMatch[1].trim() : '';

    const image = toProxiedImageUrl(imgMatch?.[1]);

    results.push({
      id,
      numericId: Number(id),
      category: config.category,
      categoryLabel: config.label,
      kicker: `صحيفة الحقيقة · ${config.label}`,
      title,
      subtitle: subtitle || title,
      authorName: 'محرر صحيفة الحقيقة',
      publishedAt: dateStr || 'تحديث اليوم',
      timestampShort: dateStr || 'اليوم',
      image,
      sourceUrl: `${SOURCE_ORIGIN}/news/s/${id}`,
      readTimeMinutes: 3,
    });
  }

  return results;
}

function parseArticleDetail(html: string, id: string): LiveArticleDetail {
  const headtitleMatch = html.match(
    /<meta[^>]+itemprop=["']headtitle["'][^>]+content=["']([^"']+)["']/i
  );
  const ogTitleMatch = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i
  );
  const h1Match = html.match(/<h1[^>]*class=["'][^"']*main-title[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i);

  const title = decodeHtmlEntities(
    headtitleMatch?.[1] ||
      (h1Match ? stripTags(h1Match[1]) : '') ||
      (ogTitleMatch?.[1]?.replace(/\s*-\s*صحيفة الحقيقة الإلكترونية\s*$/, '') ?? '')
  )
    .replace(/\s+/g, ' ')
    .trim();

  const ogDescMatch = html.match(
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i
  );
  const ogImageMatch =
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=['"]og:image['"]/i) ||
    html.match(/<meta[^>]+property=['"]og:image['"][^>]+content=["']([^"']+)["']/i);

  const authorMatch = html.match(
    /<a[^>]+href=['"]https:\/\/alhqyq\.com\/profile\/\d+['"][^>]+title=["']([^"']+)["']/i
  );
  const dateMatch = html.match(
    /<span[^>]+itemprop=["']datePublished["'][^>]*>([\s\S]*?)<\/span>/i
  );
  const viewsMatch = html.match(
    /<span[^>]+itemprop=["']reviewRating["'][^>]*>([\s\S]*?)<\/span>/i
  );

  // Determine section from breadcrumb
  const breadcrumbSectionMatch = html.match(
    /<a[^>]+href=['"]https:\/\/alhqyq\.com\/news\/l\/(\d+)['"][^>]*>([\s\S]*?)<\/a>/i
  );
  const matchedSectionId = breadcrumbSectionMatch?.[1];
  const matchedConfig = Object.values(SECTION_MAP).find(
    (cfg) => cfg.sectionId === matchedSectionId
  );

  const category = matchedConfig?.category ?? 'local';
  const categoryLabel =
    matchedConfig?.label ??
    (breadcrumbSectionMatch ? stripTags(breadcrumbSectionMatch[2]) : 'أخبار الحقيقة');

  // Extract body from <div id="textcontent" ...> up to <div class="content-end">
  let body: string[] = [];
  const textStartIdx = html.indexOf('id="textcontent"');
  if (textStartIdx !== -1) {
    const openEndIdx = html.indexOf('>', textStartIdx);
    const contentEndIdx = html.indexOf('<div class="content-end">', openEndIdx);
    const rawBodyHtml =
      openEndIdx !== -1
        ? html.slice(
            openEndIdx + 1,
            contentEndIdx !== -1 ? contentEndIdx : openEndIdx + 12000
          )
        : '';

    const normalizedBreaks = rawBodyHtml
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|h[1-6]|blockquote)>/gi, '\n\n')
      .replace(/<[^>]+>/g, '');

    body = decodeHtmlEntities(normalizedBreaks)
      .split(/\n{2,}|\n/)
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter((line) => line.length > 2);
  }

  const subtitle =
    (ogDescMatch ? decodeHtmlEntities(ogDescMatch[1]).trim() : '') ||
    body[0] ||
    title;

  if (body.length === 0 && subtitle) {
    body = [subtitle];
  }

  const wordCount = body.join(' ').split(/\s+/).filter(Boolean).length;
  const readTimeMinutes = Math.max(1, Math.min(12, Math.ceil(wordCount / 180)));

  return {
    id,
    numericId: Number(id),
    category,
    categoryLabel,
    kicker: `صحيفة الحقيقة · ${categoryLabel}`,
    title: title || `خبر رقم ${id}`,
    subtitle,
    authorName: authorMatch ? decodeHtmlEntities(authorMatch[1]).trim() : 'فريق التحرير',
    publishedAt: dateMatch ? stripTags(dateMatch[1]) : 'تحديث اليوم',
    timestampShort: dateMatch ? stripTags(dateMatch[1]).split(' ')[0] : 'اليوم',
    image: toProxiedImageUrl(ogImageMatch?.[1]),
    sourceUrl: `${SOURCE_ORIGIN}/news/s/${id}`,
    readTimeMinutes,
    viewsLabel: viewsMatch ? stripTags(viewsMatch[1]) : undefined,
    body,
  };
}

async function fetchSectionArticles(
  categoryKey: string,
  bypassCache = false
): Promise<LiveArticleSummary[]> {
  const config = SECTION_MAP[categoryKey];
  if (!config) return [];

  const cached = sectionCache.get(categoryKey);
  if (!bypassCache && cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const html = await fetchSourceHtml(`/news/l/${config.sectionId}`);
  const parsed = parseListPage(html, config);
  sectionCache.set(categoryKey, {
    data: parsed,
    expiresAt: Date.now() + SECTION_TTL_MS,
  });
  return parsed;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '12mb' }));

  // API: Live news feed from alhqyq.com
  app.get('/api/news', async (req: Request, res: Response) => {
    try {
      const requestedCategory =
        typeof req.query.category === 'string' ? req.query.category.trim() : 'all';
      const refresh = req.query.refresh === '1';

      if (requestedCategory !== 'all' && !SECTION_MAP[requestedCategory]) {
        res.status(400).json({ error: 'Invalid category parameter' });
        return;
      }

      if (requestedCategory === 'all') {
        const settled = await Promise.allSettled(
          HOME_SECTIONS.map((key) => fetchSectionArticles(key, refresh))
        );
        const mergedMap = new Map<string, LiveArticleSummary>();
        for (const result of settled) {
          if (result.status === 'fulfilled') {
            for (const item of result.value) {
              if (!mergedMap.has(item.id)) {
                mergedMap.set(item.id, item);
              }
            }
          }
        }

        const articles = Array.from(mergedMap.values()).sort(
          (a, b) => b.numericId - a.numericId
        );

        res.json({
          source: SOURCE_ORIGIN,
          fetchedAt: new Date().toISOString(),
          articles,
        });
        return;
      }

      const articles = await fetchSectionArticles(requestedCategory, refresh);
      res.json({
        source: SOURCE_ORIGIN,
        fetchedAt: new Date().toISOString(),
        articles,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch news';
      res.status(502).json({ error: message });
    }
  });

  // API: Single full article from alhqyq.com
  app.get('/api/article/:id', async (req: Request, res: Response) => {
    const id = req.params.id;
    if (!/^\d{1,10}$/.test(id)) {
      res.status(400).json({ error: 'Invalid article id' });
      return;
    }

    try {
      const cached = articleCache.get(id);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ source: SOURCE_ORIGIN, article: cached.data });
        return;
      }

      const html = await fetchSourceHtml(`/news/s/${id}`);
      const detail = parseArticleDetail(html, id);
      articleCache.set(id, {
        data: detail,
        expiresAt: Date.now() + ARTICLE_TTL_MS,
      });

      res.json({ source: SOURCE_ORIGIN, article: detail });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch article';
      res.status(502).json({ error: message });
    }
  });

  // API: Strictly allowlisted image proxy for alhqyq.com/contents/*
  app.get('/api/image', async (req: Request, res: Response) => {
    const imagePath = typeof req.query.path === 'string' ? req.query.path : '';
    if (
      !imagePath ||
      imagePath.includes('..') ||
      !SAFE_IMAGE_PATH_REGEX.test(imagePath)
    ) {
      res.status(400).send('Invalid image path');
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const upstream = await fetch(`${SOURCE_ORIGIN}${imagePath}`, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'AlHaqiqaReader/1.0 (+https://alhqyq.com)',
          Referer: `${SOURCE_ORIGIN}/`,
        },
      });
      if (!upstream.ok) {
        res.status(404).end();
        return;
      }
      const contentType = upstream.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) {
        res.status(415).end();
        return;
      }
      const arrayBuf = await upstream.arrayBuffer();
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(Buffer.from(arrayBuf));
    } catch {
      res.status(502).end();
    } finally {
      clearTimeout(timeout);
    }
  });

  // Helper: Safe MIME type validation sets
  const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const ALLOWED_AUDIO_MIMES = new Set([
    'audio/webm',
    'audio/wav',
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/ogg',
    'audio/x-m4a',
  ]);
  const ALLOWED_VOICES = new Set(['Kore', 'Charon', 'Puck', 'Fenrir', 'Zephyr']);

  const handleAiError = (res: Response, error: unknown) => {
    const raw = error instanceof Error ? error.message : '';
    if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED') || raw.includes('quota')) {
      res.status(429).json({
        error: 'تم تجاوز حد الطلبات المؤقت لخدمة الذكاء التحريري، يرجى المحاولة بعد قليل.',
      });
      return;
    }
    const isSafeArabicMessage =
      raw.length > 0 && raw.length < 220 && !raw.includes('{') && /[\u0600-\u06FF]/.test(raw);
    res.status(500).json({
      error: isSafeArabicMessage
        ? raw
        : 'حدث خطأ أثناء معالجة الطلب عبر الذكاء التحريري، يرجى المحاولة مرة أخرى.',
    });
  };

  // --- SECTION 1: EDITORIAL INTELLIGENCE (الذكاء التحريري) ---

  // 1. المراسل الشبح
  app.post('/api/ai/ghost-reporter', async (req: Request, res: Response) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const beat = typeof req.body?.beat === 'string' ? req.body.beat.trim() : 'أخبار محلية';
    if (topic.length < 3 || topic.length > 300) {
      res.status(400).json({ error: 'يرجى إدخال موضوع واضح بين ٣ و٣٠٠ حرف.' });
      return;
    }
    try {
      const data = await runGhostReporter(topic, beat.slice(0, 80));
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 2. المحرر الذاتي
  app.post('/api/ai/auto-editor', async (req: Request, res: Response) => {
    const draftText = typeof req.body?.draftText === 'string' ? req.body.draftText.trim() : '';
    const tone = typeof req.body?.tone === 'string' ? req.body.tone.trim() : 'خبري رصين';
    if (draftText.length < 15 || draftText.length > 10000) {
      res.status(400).json({ error: 'يرجى إدخال نص صحافي بين ١٥ و١٠٬٠٠٠ حرف.' });
      return;
    }
    try {
      const data = await runAutoEditor(draftText, tone.slice(0, 60));
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 3. الذكاء البصري (يدعم رفع صورة أو تحليل صورة خبر من alhqyq.com)
  app.post('/api/ai/visual-intelligence', async (req: Request, res: Response) => {
    let base64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    let mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';
    const proxiedPath = typeof req.body?.alhqyqImagePath === 'string' ? req.body.alhqyqImagePath.trim() : '';

    try {
      if (!base64 && proxiedPath) {
        if (proxiedPath.includes('..') || !SAFE_IMAGE_PATH_REGEX.test(proxiedPath)) {
          res.status(400).json({ error: 'مسار الصورة غير صالح.' });
          return;
        }
        const upstream = await fetch(`${SOURCE_ORIGIN}${proxiedPath}`, {
          headers: { Referer: `${SOURCE_ORIGIN}/` },
        });
        if (!upstream.ok) {
          res.status(404).json({ error: 'تعذر تحميل صورة الخبر من الموقع.' });
          return;
        }
        const ct = (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
        mimeType = ALLOWED_IMAGE_MIMES.has(ct) ? ct : 'image/jpeg';
        const buf = Buffer.from(await upstream.arrayBuffer());
        base64 = buf.toString('base64');
      }

      if (!base64 || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
        res.status(400).json({ error: 'يرجى اختيار صورة بصيغة JPEG أو PNG أو WebP.' });
        return;
      }
      if (base64.length > 8 * 1024 * 1024) {
        res.status(413).json({ error: 'حجم الصورة يتجاوز الحد المسموح (٥ ميغابايت).' });
        return;
      }

      const data = await runVisualIntelligence(base64, mimeType);
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 4. كاشف الحقيقة
  app.post('/api/ai/fact-check', async (req: Request, res: Response) => {
    const claim = typeof req.body?.claim === 'string' ? req.body.claim.trim() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim().toLowerCase() : '';

    if (claim.length < 5 && !imageBase64) {
      res.status(400).json({ error: 'يرجى إدخال خبر أو ادعاء أو إرفاق صورة للتحقق منها.' });
      return;
    }
    if (claim.length > 4000) {
      res.status(400).json({ error: 'النص يتجاوز الحد المسموح للتحقق.' });
      return;
    }
    let imagePayload: { base64: string; mimeType: string } | undefined;
    if (imageBase64) {
      if (!ALLOWED_IMAGE_MIMES.has(mimeType) || imageBase64.length > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'صيغة الصورة أو حجمها غير صالح.' });
        return;
      }
      imagePayload = { base64: imageBase64, mimeType };
    }

    try {
      const data = await runFactCheck(claim, imagePayload);
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 5. رفيق المؤتمرات
  app.post('/api/ai/conference-companion', async (req: Request, res: Response) => {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const rawAudioMime = typeof req.body?.audioMimeType === 'string'
      ? req.body.audioMimeType.split(';')[0].trim().toLowerCase()
      : '';
    const transcriptText = typeof req.body?.transcriptText === 'string' ? req.body.transcriptText.trim() : '';
    const meetingTitle = typeof req.body?.meetingTitle === 'string' ? req.body.meetingTitle.trim().slice(0, 140) : '';

    if (!audioBase64 && transcriptText.length < 15) {
      res.status(400).json({ error: 'يرجى تسجيل صوت أو رفع ملف صوتي أو لصق نص الاجتماع.' });
      return;
    }
    if (audioBase64) {
      if (!ALLOWED_AUDIO_MIMES.has(rawAudioMime) || audioBase64.length > 10 * 1024 * 1024) {
        res.status(400).json({ error: 'صيغة الملف الصوتي غير مدعومة أو الحجم كبير جداً.' });
        return;
      }
    }

    try {
      const data = await runConferenceCompanion({
        audioBase64: audioBase64 || undefined,
        audioMimeType: rawAudioMime || undefined,
        transcriptText: transcriptText.slice(0, 12000),
        meetingTitle,
      });
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // --- SECTION 2: STRATEGY & FORESIGHT (الاستراتيجية والاستباق) ---

  // 6. الغرفة التنبؤية
  app.post('/api/ai/predictive-room', async (req: Request, res: Response) => {
    const rawHeadlines = Array.isArray(req.body?.headlines) ? req.body.headlines : [];
    const headlines = rawHeadlines
      .filter((item: unknown): item is string => typeof item === 'string')
      .map((s: string) => s.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 15);
    const focusArea = typeof req.body?.focusArea === 'string'
      ? req.body.focusArea.trim().slice(0, 100)
      : 'الشأن السعودي والمحلي';

    try {
      const data = await runPredictiveRoom(headlines, focusArea);
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 7. مقياس الأثر
  app.post('/api/ai/impact-meter', async (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (title.length < 5 || content.length < 15) {
      res.status(400).json({ error: 'يرجى اختيار خبر أو إدخال عنوان ونص واضح لقياس الأثر.' });
      return;
    }
    try {
      const data = await runImpactMeter(title.slice(0, 300), content.slice(0, 6000));
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 8. لوحة الكاتب
  app.post('/api/ai/writer-coach', async (req: Request, res: Response) => {
    const writerName = typeof req.body?.writerName === 'string' ? req.body.writerName.trim() : 'محرر الحقيقة';
    const sampleTitle = typeof req.body?.sampleTitle === 'string' ? req.body.sampleTitle.trim() : '';
    const sampleText = typeof req.body?.sampleText === 'string' ? req.body.sampleText.trim() : '';
    if (sampleText.length < 20) {
      res.status(400).json({ error: 'يرجى اختيار مادة أو إدخال نص لتحليل أداء الكاتب.' });
      return;
    }
    try {
      const data = await runWriterCoach(
        writerName.slice(0, 80),
        sampleTitle.slice(0, 300),
        sampleText.slice(0, 6000)
      );
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 9. صندوق الأفكار
  app.post('/api/ai/ideas-box', async (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';
    const city = typeof req.body?.city === 'string' ? req.body.city.trim() : '';
    if (title.length < 4 || details.length < 10) {
      res.status(400).json({ error: 'يرجى كتابة عنوان وتفاصيل واضحة للمقترح.' });
      return;
    }
    try {
      const data = await runSmartIdeaTriage(
        title.slice(0, 200),
        details.slice(0, 2000),
        city.slice(0, 60)
      );
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 10. الأرشيف الحي
  app.post('/api/ai/living-archive', async (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const publishedAt = typeof req.body?.publishedAt === 'string' ? req.body.publishedAt.trim() : 'أرشيف الحقيقة';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (title.length < 4 || content.length < 15) {
      res.status(400).json({ error: 'يرجى اختيار مادة أرشيفية صالحة لإعادة التدوير.' });
      return;
    }
    try {
      const data = await runLivingArchive(
        title.slice(0, 300),
        publishedAt.slice(0, 80),
        content.slice(0, 6000)
      );
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // --- SECTION 3: READER EXPERIENCE (تجربة القارئ) ---

  // 11. العنوان المتكيف
  app.post('/api/ai/adaptive-headlines', async (req: Request, res: Response) => {
    const persona = typeof req.body?.persona === 'string' ? req.body.persona.trim() : '';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    const items = rawItems
      .filter(
        (x: unknown): x is { id: string; title: string; subtitle: string } =>
          typeof x === 'object' &&
          x !== null &&
          typeof (x as { id?: unknown }).id === 'string' &&
          typeof (x as { title?: unknown }).title === 'string'
      )
      .slice(0, 8)
      .map((x: { id: string; title: string; subtitle?: string }) => ({
        id: x.id.slice(0, 60),
        title: x.title.slice(0, 250),
        subtitle: (x.subtitle ?? '').slice(0, 350),
      }));

    if (!persona || items.length === 0) {
      res.status(400).json({ error: 'يرجى تحديد اهتمام القارئ وتوفر عناوين للتكييف.' });
      return;
    }
    try {
      const adapted = await runAdaptiveHeadlines(items, persona.slice(0, 120));
      res.json({ persona, adapted });
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 12. الموجز الصوتي (Gemini 3.8 TTS)
  app.post('/api/ai/audio-brief', async (req: Request, res: Response) => {
    const rawHeadlines = Array.isArray(req.body?.headlines) ? req.body.headlines : [];
    const voiceInput = typeof req.body?.voiceName === 'string' ? req.body.voiceName.trim() : 'Kore';
    const voiceName = (ALLOWED_VOICES.has(voiceInput) ? voiceInput : 'Kore') as
      | 'Kore'
      | 'Charon'
      | 'Puck'
      | 'Fenrir'
      | 'Zephyr';

    const headlines = rawHeadlines
      .filter(
        (x: unknown): x is { title: string; categoryLabel?: string; subtitle?: string } =>
          typeof x === 'object' &&
          x !== null &&
          typeof (x as { title?: unknown }).title === 'string'
      )
      .slice(0, 5)
      .map((x: { title: string; categoryLabel?: string; subtitle?: string }) => ({
        title: x.title.slice(0, 250),
        categoryLabel: (x.categoryLabel ?? 'أخبار الحقيقة').slice(0, 60),
        subtitle: (x.subtitle ?? '').slice(0, 300),
      }));

    if (headlines.length === 0) {
      res.status(400).json({ error: 'لا توجد أخبار متاحة حالياً لتوليد الموجز الصوتي.' });
      return;
    }

    try {
      const data = await runAudioBrief(headlines, voiceName);
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // 14. روبوت المصادر
  app.post('/api/ai/source-bot', async (req: Request, res: Response) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (title.length < 4 && content.length < 15) {
      res.status(400).json({ error: 'يرجى تحديد خبر أو إدخال نص لإدراج المراجع والمصادر.' });
      return;
    }
    try {
      const data = await runSourceBot(title.slice(0, 300), content.slice(0, 6000));
      res.json(data);
    } catch (error) {
      handleAiError(res, error);
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Haqiqa Electronic Newspaper server listening on port ${PORT}`);
  });
}

startServer();
