import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const MODEL_TEXT = 'gemini-4-hydrogen';
const MODEL_TRANSCRIBE = 'gemini-3.5-transcribe';
const MODEL_TTS = 'gemini-3.8-flash-lite-tts';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

export interface GroundingSource {
  title: string;
  uri: string;
}

function assertApiKey() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('مفتاح Gemini API غير مُعدّ في إعدادات الخادم (Settings > Secrets).');
  }
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function extractGroundingSources(
  response: Awaited<ReturnType<typeof ai.models.generateContent>>
): GroundingSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const web = chunk?.web;
    if (web?.uri && isSafeHttpUrl(web.uri) && !seen.has(web.uri)) {
      seen.add(web.uri);
      sources.push({
        title: (web.title || web.uri).trim(),
        uri: web.uri,
      });
    }
  }
  return sources.slice(0, 8);
}

function parseJsonSafe<T>(raw: string | undefined, fallbackError: string): T {
  const cleaned = (raw ?? '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(fallbackError);
  }
}

async function generateWithOptionalSearch(
  contents: Parameters<typeof ai.models.generateContent>[0]['contents'],
  thinkingLevel: ThinkingLevel
) {
  try {
    return await ai.models.generateContent({
      model: MODEL_TEXT,
      contents,
      config: {
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel },
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
      return await ai.models.generateContent({
        model: MODEL_TEXT,
        contents,
        config: {
          thinkingConfig: { thinkingLevel },
        },
      });
    }
    throw err;
  }
}

// 1. المراسل الشبح: رصد وتحرير الأخبار العاجلة آلياً (مع بحث مباشر)
export async function runGhostReporter(topic: string, beat: string) {
  assertApiKey();
  const prompt = `أنت "المراسل الشبح" في غرفة أخبار صحيفة الحقيقة الإلكترونية (alhqyq.com).
المطلوب: رصد أحدث التطورات الحقيقية اليوم حول الموضوع التالي: "${topic}" ضمن قسم "${beat}" باستخدام البحث المباشر، ثم تحرير خبر عاجل صحافي متكامل باللغة العربية الفصحى الرصينة وفق أسلوب الصحافة السعودية المهنية.

نسّق ردك بوضوح عبر الأقسام التالية بالعربية:
- العنوان الرئيسي
- خبر عاجل (سطر واحد مكثف)
- المقدمة الخبرية
- التفاصيل والسياق (3 فقرات موجزة وموثقة)
- زاوية المتابعة المقترحة للمراسل الميداني`;

  const response = await generateWithOptionalSearch(prompt, ThinkingLevel.LOW);

  return {
    report: (response.text ?? '').trim(),
    sources: extractGroundingSources(response),
    generatedAt: new Date().toISOString(),
  };
}

// 2. المحرر الذاتي: تصحيح وتحسين النصوص بضغطة زر
export async function runAutoEditor(draftText: string, tone: string) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت "المحرر الذاتي" في صحيفة الحقيقة الإلكترونية.
قم بتدقيق النص التالي لغوياً وإملائياً وأسلوبياً وتحسين سبكه الصحافي بالأسلوب: "${tone}".
النص الأصلي:
"""
${draftText}
"""`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          editedText: {
            type: Type.STRING,
            description: 'النص الصحافي المصحح والمحسّن بالكامل باللغة العربية',
          },
          suggestedHeadlines: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'ثلاثة عناوين صحافية احترافية مقترحة',
          },
          corrections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['original', 'improved', 'reason'],
            },
            description: 'أبرز التعديلات اللغوية والأسلوبية التي أُجريت',
          },
          readabilitySummary: {
            type: Type.STRING,
            description: 'ملخص موجز لمستوى جودة النص وسلاسته بعد التحرير',
          },
        },
        required: [
          'editedText',
          'suggestedHeadlines',
          'corrections',
          'readabilitySummary',
        ],
      },
    },
  });

  return parseJsonSafe<{
    editedText: string;
    suggestedHeadlines: string[];
    corrections: { original: string; improved: string; reason: string }[];
    readabilitySummary: string;
  }>(response.text, 'تعذر تحليل مخرجات المحرر الذاتي.');
}

// 3. الذكاء البصري: تحليل الصور وقصها وتصنيفها تلقائياً
export async function runVisualIntelligence(
  base64Image: string,
  mimeType: string
) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Image,
          },
        },
        {
          text: `أنت وحدة "الذكاء البصري" في صحيفة الحقيقة الإلكترونية.
حلل هذه الصورة الصحافية وأعد JSON دقيقاً يتضمن:
- التصنيف الصحافي الأنسب من أقسام الحقيقة (أخبار محلية، تقارير الحقيقة، اقتصاد، رياضة، ثقافة، علوم وتقنية، سياحة، صحية، اجتماعية).
- تعليق صحافي احترافي (Caption) ووصف بديل (Alt text) بالعربية.
- أبرز العناصر البصرية المكتشفة.
- نقطة التركيز المثالية للقص التلقائي (focalX من 0 إلى 100، focalY من 0 إلى 100) وتقييم ملاءمة الصورة للنشر في الصفحة الرئيسية.`,
        },
      ],
    },
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          caption: { type: Type.STRING },
          altText: { type: Type.STRING },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          focalX: {
            type: Type.NUMBER,
            description: 'النسبة المئوية الأفقية لنقطة التركيز من 0 إلى 100',
          },
          focalY: {
            type: Type.NUMBER,
            description: 'النسبة المئوية الرأسية لنقطة التركيز من 0 إلى 100',
          },
          qualityAssessment: { type: Type.STRING },
          editorialRecommendation: { type: Type.STRING },
        },
        required: [
          'category',
          'caption',
          'altText',
          'tags',
          'focalX',
          'focalY',
          'qualityAssessment',
          'editorialRecommendation',
        ],
      },
    },
  });

  return parseJsonSafe<{
    category: string;
    caption: string;
    altText: string;
    tags: string[];
    focalX: number;
    focalY: number;
    qualityAssessment: string;
    editorialRecommendation: string;
  }>(response.text, 'تعذر تحليل الصورة.');
}

// 4. كاشف الحقيقة: التحقق الفوري من صحة الأخبار والصور (مع بحث مباشر)
export async function runFactCheck(
  claim: string,
  image?: { base64: string; mimeType: string }
) {
  assertApiKey();
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [];

  if (image) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.base64,
      },
    });
  }

  parts.push({
    text: `أنت وحدة "كاشف الحقيقة" للتحقق الصحافي في صحيفة الحقيقة الإلكترونية.
افحص الادعاء أو الخبر (والصورة المرفقة إن وجدت) باستخدام البحث المباشر بموضوعية وصرامة مهنية:
"${claim || 'تحقق من سياق الصورة المرفقة ومدى أصالتها.'}"

التزم في إجابتك العربية الواضحة بالبنية التالية:
الحكم التحريري: (اختر واحداً بدقة: صحيح / صحيح جزئياً / مضلل أو خارج السياق / غير مؤكد / مفبرك)
خلاصة التحقق: (فقرة مركزة توضح النتيجة)
الأدلة والقرائن: (3 إلى 4 نقاط واضحة ومحددة)
التوصية التحريرية للناشر: (هل يُنشر أم يحتاج توضيحاً أو تصحيحاً؟)`,
  });

  const response = await generateWithOptionalSearch({ parts }, ThinkingLevel.MEDIUM);

  const fullText = (response.text ?? '').trim();
  let verdict: 'صحيح' | 'صحيح جزئياً' | 'مضلل' | 'غير مؤكد' | 'مفبرك' = 'غير مؤكد';
  if (/الحكم التحريري[:\s]*.*مفبرك/.test(fullText)) verdict = 'مفبرك';
  else if (/الحكم التحريري[:\s]*.*مضلل/.test(fullText)) verdict = 'مضلل';
  else if (/الحكم التحريري[:\s]*.*صحيح جزئياً/.test(fullText)) verdict = 'صحيح جزئياً';
  else if (/الحكم التحريري[:\s]*.*صحيح/.test(fullText)) verdict = 'صحيح';

  return {
    verdict,
    analysis: fullText,
    sources: extractGroundingSources(response),
    checkedAt: new Date().toISOString(),
  };
}

// 5. رفيق المؤتمرات: تلخيص صوتي فوري للاجتماعات (تفريغ صوتي + تلخيص صحافي)
export async function runConferenceCompanion(input: {
  audioBase64?: string;
  audioMimeType?: string;
  transcriptText?: string;
  meetingTitle?: string;
}) {
  assertApiKey();
  let transcript = (input.transcriptText ?? '').trim();

  if (input.audioBase64 && input.audioMimeType) {
    const transcribeRes = await ai.models.generateContent({
      model: MODEL_TRANSCRIBE,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: input.audioMimeType,
              data: input.audioBase64,
            },
          },
          {
            text: 'فرّغ هذا التسجيل الصوتي بدقة باللغة العربية الفصحى مع الحفاظ على الأسماء والأرقام كما وردت.',
          },
        ],
      },
    });
    transcript = (transcribeRes.text ?? '').trim();
  }

  if (!transcript) {
    throw new Error('لم يتم العثور على نص أو محتوى صوتي قابل للتفريغ.');
  }

  const summaryRes = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت "رفيق المؤتمرات" في صحيفة الحقيقة الإلكترونية.
عنوان الاجتماع أو المؤتمر: "${input.meetingTitle || 'مؤتمر صحافي / اجتماع تحريري'}"
النص المفرّغ:
"""
${transcript}
"""
لخّص الاجتماع مهنياً واستخرج أبرز القرارات والتصريحات وصغ خبراً صحافياً جاهزاً للنشر.`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          keyDecisions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          notableQuotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          pressReleaseTitle: { type: Type.STRING },
          pressReleaseBody: { type: Type.STRING },
        },
        required: [
          'executiveSummary',
          'keyDecisions',
          'notableQuotes',
          'pressReleaseTitle',
          'pressReleaseBody',
        ],
      },
    },
  });

  const structured = parseJsonSafe<{
    executiveSummary: string;
    keyDecisions: string[];
    notableQuotes: string[];
    pressReleaseTitle: string;
    pressReleaseBody: string;
  }>(summaryRes.text, 'تعذر تلخيص محضر المؤتمر.');

  return {
    transcript,
    ...structured,
  };
}

// 6. الغرفة التنبؤية: توقع التريندات قبل حدوثها
export async function runPredictiveRoom(
  recentHeadlines: string[],
  focusArea: string
) {
  assertApiKey();
  const prompt = `أنت "الغرفة التنبؤية" في صحيفة الحقيقة الإلكترونية (alhqyq.com).
بناءً على أحدث عناوين الصحيفة اليوم:
${recentHeadlines.slice(0, 12).map((h, i) => `${i + 1}. ${h}`).join('\n')}

وباستخدام البحث المباشر لاستشراف الاهتمامات الصاعدة في مجال "${focusArea}" خلال الـ 24 إلى 72 ساعة القادمة في السعودية والمنطقة، قدّم 4 توقعات صحافية استباقية دقيقة.
لكل توقع اذكر بوضوح:
1) العنوان المتوقع للتريند
2) لماذا سيتصاعد قريباً (المؤشر المبكر)
3) زاوية التغطية الاستباقية المقترحة لصحيفة الحقيقة
4) الإطار الزمني المتوقع ومستوى الأولوية (عاجل / مرتفع / متوسط)`;

  const response = await generateWithOptionalSearch(prompt, ThinkingLevel.MEDIUM);

  return {
    forecast: (response.text ?? '').trim(),
    sources: extractGroundingSources(response),
    generatedAt: new Date().toISOString(),
  };
}

// 7. مقياس الأثر: قياس الأثر الاجتماعي الحقيقي للخبر
export async function runImpactMeter(title: string, content: string) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت "مقياس الأثر الاجتماعي" في صحيفة الحقيقة الإلكترونية.
قيّم الأثر الاجتماعي والخدمي والاقتصادي الحقيقي للخبر التالي بموضوعية (من 0 إلى 100 لكل محور) دون مبالغة:
العنوان: "${title}"
النص: "${content}"`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          overallImpact: { type: Type.INTEGER },
          impactLevelLabel: { type: Type.STRING },
          dimensions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                score: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
              },
              required: ['name', 'score', 'explanation'],
            },
          },
          affectedCommunities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          followUpAngles: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'overallImpact',
          'impactLevelLabel',
          'dimensions',
          'affectedCommunities',
          'followUpAngles',
        ],
      },
    },
  });

  return parseJsonSafe<{
    overallImpact: number;
    impactLevelLabel: string;
    dimensions: { name: string; score: number; explanation: string }[];
    affectedCommunities: string[];
    followUpAngles: string[];
  }>(response.text, 'تعذر حساب مقياس الأثر.');
}

// 8. لوحة الكاتب: تحليل أداء المحررين وتطويرهم
export async function runWriterCoach(
  writerName: string,
  sampleTitle: string,
  sampleText: string
) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت المستشار التحريري في "لوحة الكاتب" بصحيفة الحقيقة الإلكترونية.
حلّل أسلوب المحرر "${writerName}" بناءً على المادة التالية وقدّم تقييماً مهنياً بناءً لتطوير أدائه الصحافي:
العنوان: "${sampleTitle}"
النص: "${sampleText}"`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          strengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          growthAreas: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          metrics: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                score: { type: Type.INTEGER },
              },
              required: ['label', 'score'],
            },
          },
          coachingTip: { type: Type.STRING },
        },
        required: ['strengths', 'growthAreas', 'metrics', 'coachingTip'],
      },
    },
  });

  return parseJsonSafe<{
    strengths: string[];
    growthAreas: string[];
    metrics: { label: string; score: number }[];
    coachingTip: string;
  }>(response.text, 'تعذر تحليل أداء الكاتب.');
}

// 9. صندوق الأفكار: تقييم مقترحات الجمهور الذكية وتصنيفها
export async function runSmartIdeaTriage(
  title: string,
  details: string,
  city: string
) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت محرر "صندوق الأفكار" في صحيفة الحقيقة الإلكترونية.
قيّم مقترح القارئ التالي من مدينة "${city || 'المملكة'}" وحوّله إلى خطة تغطية صحافية عملية:
العنوان المقترح: "${title}"
التفاصيل: "${details}"`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          recommendedSection: { type: Type.STRING },
          editorialAngle: { type: Type.STRING },
          priorityLabel: { type: Type.STRING },
          interviewQuestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'recommendedSection',
          'editorialAngle',
          'priorityLabel',
          'interviewQuestions',
        ],
      },
    },
  });

  return parseJsonSafe<{
    recommendedSection: string;
    editorialAngle: string;
    priorityLabel: string;
    interviewQuestions: string[];
  }>(response.text, 'تعذر تحليل مقترح الجمهور.');
}

// 10. الأرشيف الحي: إعادة تدوير المحتوى القديم القيم
export async function runLivingArchive(
  title: string,
  publishedAt: string,
  content: string
) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت محرر "الأرشيف الحي" في صحيفة الحقيقة الإلكترونية.
أعد تدوير هذه المادة الأرشيفية (تاريخ النشر: ${publishedAt}) إلى قوالب حديثة جذابة تحافظ على قيمتها المعرفية وتجدد صلتها بالقارئ اليوم:
العنوان: "${title}"
النص: "${content}"`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          updatedHeadline: { type: Type.STRING },
          freshAngleBrief: { type: Type.STRING },
          xThread: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'سلسلة من 4 تغريدات موجزة لحساب @Al_hqyqa',
          },
          podcastScript: {
            type: Type.STRING,
            description: 'مقدمة سكريبت قصير لبودكاست الحقيقة مدته 45 ثانية',
          },
          thenVsNowCard: {
            type: Type.STRING,
            description: 'فقرة مقارنة: ماذا تغيّر منذ نشر هذا الملف؟',
          },
        },
        required: [
          'updatedHeadline',
          'freshAngleBrief',
          'xThread',
          'podcastScript',
          'thenVsNowCard',
        ],
      },
    },
  });

  return parseJsonSafe<{
    updatedHeadline: string;
    freshAngleBrief: string;
    xThread: string[];
    podcastScript: string;
    thenVsNowCard: string;
  }>(response.text, 'تعذر إعادة تدوير المادة الأرشيفية.');
}

// 11. العنوان المتكيف: تغيير العناوين حسب اهتمام القارئ
export async function runAdaptiveHeadlines(
  items: { id: string; title: string; subtitle: string }[],
  persona: string
) {
  assertApiKey();
  const response = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `أنت محرر "العنوان المتكيف" في صحيفة الحقيقة الإلكترونية.
أعد صياغة العناوين التالية بدقة وأمانة صحافية (دون تحريف للوقائع) بحيث تبرز الزاوية التي تهم القارئ صاحب الاهتمام: "${persona}".
القائمة:
${JSON.stringify(items.slice(0, 8))}`,
    config: {
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            adaptedTitle: { type: Type.STRING },
            whyItMatters: { type: Type.STRING },
          },
          required: ['id', 'adaptedTitle', 'whyItMatters'],
        },
      },
    },
  });

  return parseJsonSafe<
    { id: string; adaptedTitle: string; whyItMatters: string }[]
  >(response.text, 'تعذر تكييف العناوين.');
}

// 12. الموجز الصوتي: نشرة يومية مسموعة (سكريبت + TTS WAV عبر gemini-3.8-flash-lite-tts)
export async function runAudioBrief(
  headlines: { title: string; categoryLabel: string; subtitle: string }[],
  voiceName: 'Kore' | 'Charon' | 'Puck' | 'Fenrir' | 'Zephyr' = 'Kore'
) {
  assertApiKey();
  const scriptRes = await ai.models.generateContent({
    model: MODEL_TEXT,
    contents: `اكتب نص "الموجز الصوتي اليومي" لصحيفة الحقيقة الإلكترونية باللغة العربية الفصحى السلسة الواضحة للنطق الإذاعي (بحدود 120 إلى 150 كلمة فقط، دون رموز أو نجوم أو تنسيق ماركداون).
ابدأ بـ: "أهلاً بكم في الموجز الصوتي اليومي من صحيفة الحقيقة الإلكترونية، حيث تكون الحقيقة نكون."
ولخّص بإيقاع إذاعي رصين أبرز هذه الأخبار:
${headlines
  .slice(0, 5)
  .map((h, i) => `${i + 1}. [${h.categoryLabel}] ${h.title} — ${h.subtitle}`)
  .join('\n')}
واختم بجملة وداع إذاعية قصيرة.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const script = (scriptRes.text ?? '').replace(/[*#_`]/g, '').trim();
  if (!script) {
    throw new Error('تعذر توليد نص الموجز الصوتي.');
  }

  const ttsRes = await ttsAi.models.generateContent({
    model: MODEL_TTS,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: script,
            speechMetadata: {
              style: 'Clear, authoritative Arabic news broadcast anchor, calm and articulate',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const audioBase64 =
    ttsRes.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

  if (!audioBase64) {
    throw new Error('تعذر توليد الصوت من نموذج النطق.');
  }

  return {
    script,
    audioBase64,
    mimeType: 'audio/wav',
    generatedAt: new Date().toISOString(),
  };
}

// 14. روبوت المصادر: إدراج المراجع تلقائياً مع بحث مباشر
export async function runSourceBot(title: string, content: string) {
  assertApiKey();
  const response = await generateWithOptionalSearch(
    `أنت "روبوت المصادر" في صحيفة الحقيقة الإلكترونية.
اقرأ الخبر التالي وابحث عبر المصادر الرسمية والموثوقة عن المراجع والوثائق والجهات الداعمة لوقائعه، ثم أعد:
1) ملخصاً للوقائع القابلة للتوثيق مرقماً [1]، [2]، [3]...
2) قائمة المراجع الرسمية والجهات ذات الصلة مع وصف موجز لكل مرجع.

العنوان: "${title}"
النص: "${content}"`,
    ThinkingLevel.LOW
  );

  return {
    annotatedSummary: (response.text ?? '').trim(),
    sources: extractGroundingSources(response),
    generatedAt: new Date().toISOString(),
  };
}
