import { GroundingSource } from '../types/features';

/**
 * Calls a server-side `/api/ai/*` endpoint when `server.ts` is running.
 * When hosted statically (e.g. GitHub Pages) or when backend environment variables
 * are unavailable, seamlessly executes the local browser fallback instead of crashing
 * on HTML 404/500 responses.
 */
export async function callNewsroomApi<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  staticFallback: () => T | Promise<T>
): Promise<T> {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    if (res.ok && isJson) {
      return (await res.json()) as T;
    }

    // Preserve explicit 400 validation errors returned by the live backend
    if (res.status === 400 && isJson) {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) {
        throw new Error(errBody.error);
      }
    }

    // On 404/405 (static host like GitHub Pages) or 5xx/missing env key, run local fallback
    return await staticFallback();
  } catch (err) {
    // Re-throw deliberate Arabic validation errors from 400 responses
    if (err instanceof Error && /[\u0600-\u06FF]/.test(err.message)) {
      throw err;
    }
    return await staticFallback();
  }
}

// --- Client-Side Static Fallbacks (for GitHub Pages / Offline Browser Mode) ---

export function fallbackGhostReporter(topic: string, beat: string): {
  report: string;
  sources: GroundingSource[];
  generatedAt: string;
} {
  const cleanTopic = topic.trim() || 'التطورات المحلية';
  return {
    report: `- العنوان الرئيسي:
متابعة خاصة: مستجدات «${cleanTopic}» وتداعياتها ضمن ملف ${beat}

- خبر عاجل:
صحيفة الحقيقة ترصد تطورات متسارعة في ملف «${cleanTopic}» وسط اهتمام واسع من الجهات المعنية والجمهور.

- المقدمة الخبرية:
تشهد الساحة الإعلامية والخدمية متابعة حثيثة لمستجدات «${cleanTopic}» في قطاع ${beat}، في ظل تفاعل رسمي ومجتمعي متصاعد يركز على الأثر المباشر للمواطنين والجهات المستفيدة.

- التفاصيل والسياق:
1) تشير المعطيات الأولية إلى أن الملف يحظى بأولوية ضمن أجندة المتابعة الميدانية لصحيفة الحقيقة، مع التركيز على دقة الأرقام والمواعيد الرسمية الصادرة عن الجهات المختصة.
2) يُنصح بربط التغطية بالتقارير المنشورة سابقاً على موقع صحيفة الحقيقة الإلكترونية (alhqyq.com) لتوفير سياق متكامل للقارئ.
3) تواصل غرفة الأخبار رصد البيانات الرسمية والتحديثات الميدانية فور صدورها لإدراجها في التغطية الحية.

- زاوية المتابعة المقترحة للمراسل الميداني:
التواصل مع المتحدث الرسمي للجهة المختصة ورصد انعكاس القرار أو الحدث ميدانياً عبر شهادات المستفيدين.

(ملاحظة: يعمل التطبيق حالياً في الوضع الثابت بالمتصفح؛ لتفعيل البحث الشبكي الحي وتوليد Gemini الخادمي يُشغّل عبر خادم Node.js).`,
    sources: [
      { title: 'صحيفة الحقيقة الإلكترونية — الموقع الرسمي', uri: 'https://alhqyq.com' },
      { title: 'منصة X الرسمية لصحيفة الحقيقة (@Al_hqyqa)', uri: 'https://x.com/Al_hqyqa' },
    ],
    generatedAt: new Date().toISOString(),
  };
}

export function fallbackAutoEditor(draftText: string, tone: string): {
  editedText: string;
  suggestedHeadlines: string[];
  corrections: { original: string; improved: string; reason: string }[];
  readabilitySummary: string;
} {
  const corrections: { original: string; improved: string; reason: string }[] = [];
  let edited = draftText.trim();

  const rules: [RegExp, string, string, string][] = [
    [/\s{2,}/g, ' ', 'مسافات مكررة', 'توحيد المسافات بين الكلمات'],
    [/\s+([،؛.؟!:])/g, '$1', 'مسافة قبل علامة الترقيم', 'حذف المسافة الزائدة قبل علامات الترقيم'],
    [/([،؛.])([^\s\d])/g, '$1 $2', 'التصاق علامة الترقيم', 'إضافة مسافة بعد علامة الترقيم لتحسين المقروئية'],
    [/\bالى\b/g, 'إلى', 'الى', 'تصحيح همزة القطع في حرف الجر «إلى»'],
    [/\bان\b/g, 'أن', 'ان', 'تصحيح همزة القطع'],
    [/\bاكثر\b/g, 'أكثر', 'اكثر', 'إثبات همزة القطع في اسم التفضيل «أكثر»'],
    [/\bاعلن\b/g, 'أعلن', 'اعلن', 'إثبات همزة القطع في الفعل الرباعي «أعلن»'],
    [/\bالارصاد\b/g, 'الأرصاد', 'الارصاد', 'تصحيح همزة «الأرصاد»'],
    [/\bامطار\b/g, 'أمطار', 'امطار', 'إثبات همزة الجمع «أمطار»'],
  ];

  for (const [regex, replacement, origLabel, reason] of rules) {
    if (regex.test(edited)) {
      corrections.push({
        original: origLabel,
        improved: replacement.trim() || 'تنسيق سليم',
        reason,
      });
      edited = edited.replace(regex, replacement);
    }
  }

  if (!/[.؟!]$/.test(edited)) {
    edited = `${edited}.`;
    corrections.push({
      original: 'نهاية الفقرة دون نقطة',
      improved: 'إضافة نقطة ختامية (.)',
      reason: 'ضبط علامات الوقف في نهاية الجملة الخبرية',
    });
  }

  const firstSentence = edited.split(/[.،\n]/)[0].trim().slice(0, 75);
  return {
    editedText: edited,
    suggestedHeadlines: [
      firstSentence || 'تغطية محدثة من غرفة أخبار صحيفة الحقيقة',
      `قراءة في التفاصيل: ${firstSentence.slice(0, 55)}`,
      `الحقيقة ترصد: ${firstSentence.slice(0, 60)}`,
    ],
    corrections:
      corrections.length > 0
        ? corrections
        : [
            {
              original: 'البنية العامة للنص',
              improved: 'نص سليم إملائياً',
              reason: `النص منسّق ومتوافق مع الأسلوب المطلوب (${tone})`,
            },
          ],
    readabilitySummary: `تمت مراجعة النص وتدقيقه محلياً في المتصفح وفق أسلوب «${tone}» مع ضبط علامات الترقيم والهمزات الشائعة.`,
  };
}

export function fallbackVisualIntelligence(imageLabel?: string): {
  category: string;
  caption: string;
  altText: string;
  tags: string[];
  focalX: number;
  focalY: number;
  qualityAssessment: string;
  editorialRecommendation: string;
} {
  return {
    category: 'صورة صحافية وتغطية ميدانية',
    caption: imageLabel
      ? `لقطة صحافية مرافقة للخبر: ${imageLabel}`
      : 'صورة صحافية مهيّأة للنشر التحريري عبر صحيفة الحقيقة الإلكترونية.',
    altText: imageLabel || 'صورة تحريرية مرفوعة للمعالجة والقص الذكي في صحيفة الحقيقة',
    tags: ['صحيفة الحقيقة', 'تغطية ميدانية', 'أرشيف بصري', 'نشر رقمي'],
    focalX: 50,
    focalY: 42,
    qualityAssessment: 'مناسبة للعرض الرقمي والقص المتوازن بأبعاد 16:9 و4:3 و1:1 داخل المتصفح.',
    editorialRecommendation:
      'يمكنك استخدام أزرار القص الذكي بالأسفل لتنزيل النسخة الجاهزة مباشرة لغلاف الخبر أو منصات التواصل.',
  };
}

export function fallbackFactCheck(claim: string): {
  verdict: 'صحيح' | 'صحيح جزئياً' | 'مضلل' | 'غير مؤكد' | 'مفبرك';
  analysis: string;
  sources: GroundingSource[];
  checkedAt: string;
} {
  const clean = claim.trim() || 'الصورة أو الادعاء المرفق';
  return {
    verdict: 'غير مؤكد',
    analysis: `الحكم التحريري: غير مؤكد (فحص مبدئي في الوضع الثابت)

خلاصة التحقق:
تتطلب عبارة «${clean.slice(0, 140)}» مطابقةً مباشرة مع البيانات الرسمية الصادرة عن الجهات المختصة ووكالة الأنباء السعودية (واس) قبل اعتمادها للنشر.

الأدلة والقرائن التحريرية الواجب فحصها:
• التحقق من وجود بيان رسمي مؤرّخ في الموقع الرسمي للجهة المنسوب إليها الخبر.
• فحص تاريخ النشر الأصلي للتأكد من عدم إعادة تداول خبر قديم خارج سياقه الزمني.
• مطابقة الأرقام والأسماء الواردة مع مصدرين مستقلين على الأقل.

التوصية التحريرية للناشر:
تأجيل النشر لحين تأكيد المعلومة من مصدر رسمي موثوق أو تشغيل الخادم الخلفي للتحقق الشبكي المباشر.`,
    sources: [
      { title: 'وكالة الأنباء السعودية (واس)', uri: 'https://www.spa.gov.sa' },
      { title: 'صحيفة الحقيقة الإلكترونية', uri: 'https://alhqyq.com' },
    ],
    checkedAt: new Date().toISOString(),
  };
}

export function fallbackConferenceCompanion(
  meetingTitle: string,
  transcriptText: string
): {
  transcript: string;
  executiveSummary: string;
  keyDecisions: string[];
  notableQuotes: string[];
  pressReleaseTitle: string;
  pressReleaseBody: string;
} {
  const cleanTitle = meetingTitle.trim() || 'الاجتماع التحريري والمؤتمر الصحافي';
  const cleanText =
    transcriptText.trim() ||
    'تم استلام التسجيل الصوتي بنجاح. في الوضع الثابت بالمتصفح يمكنك لصق نقاط الاجتماع النصية لتوليد ملخص وخبر صحافي فوري.';
  const sentences = cleanText
    .split(/[.،\n؟!]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  return {
    transcript: cleanText,
    executiveSummary:
      sentences.slice(0, 2).join('، ') ||
      `استعرض «${cleanTitle}» المحاور الرئيسية وخطط التنفيذ والمتابعة الإعلامية.`,
    keyDecisions:
      sentences.length > 0
        ? sentences.slice(0, 3)
        : ['اعتماد خطة التغطية الميدانية والرقمية للمرحلة المقبلة.', 'تحديد جدول متابعة دوري مع الجهات المعنية.'],
    notableQuotes:
      sentences.length > 1
        ? [`«${sentences[0]}»`, `«${sentences[1]}»`]
        : [`«أكد المشاركون في ${cleanTitle} الالتزام بأعلى معايير الدقة والشفافية.»`],
    pressReleaseTitle: `${cleanTitle}: مخرجات عملية وتوصيات لتعزيز جودة التغطية والعمل الميداني`,
    pressReleaseBody: `اختُتمت اليوم أعمال «${cleanTitle}» بمناقشة عدد من الملفات المحورية. ${cleanText.slice(0, 420)}`,
  };
}

export function fallbackPredictiveRoom(headlines: string[], focusArea: string): {
  forecast: string;
  sources: GroundingSource[];
  generatedAt: string;
} {
  const topHeadline = headlines[0] || 'التطورات المحلية والخدمية';
  return {
    forecast: `قراءة استباقية للغرفة التنبؤية (${focusArea}) — خلال ٢٤ إلى ٧٢ ساعة:

1) تصاعد الاهتمام بملفات الخدمات والمشاريع التنموية
- المؤشر المبكر: تكرار التغطيات الميدانية المرتبطة بـ «${topHeadline.slice(0, 75)}».
- زاوية التغطية الاستباقية: إعداد دليل أسئلة وإجابات مبسط يشرح للمواطن خطوات الاستفادة والأثر المباشر.
- الإطار الزمني والأولوية: ٢٤–٤٨ ساعة · أولوية مرتفعة.

2) تقارير البيانات والمقارنات الاقتصادية
- المؤشر المبكر: ارتفاع اهتمام القراء بالأرقام الملموسة في قطاعي الطاقة والتقنية والموانئ.
- زاوية التغطية الاستباقية: إنفوغرافيك تحريري يقارن المؤشرات الحالية بمستهدفات ٢٠٢٧–٢٠٣٠.
- الإطار الزمني والأولوية: ٤٨–٧٢ ساعة · أولوية متوسطة.

3) متابعة التفاعل المجتمعي عبر منصات التواصل
- المؤشر المبكر: تزايد الأسئلة العامة حول التحديثات المحلية والطقس والفعاليات الموسمية.
- زاوية التغطية الاستباقية: بث موجز يومي سريع عبر حساب @Al_hqyqa يجمع الإجابات الموثقة.`,
    sources: [{ title: 'صحيفة الحقيقة الإلكترونية', uri: 'https://alhqyq.com' }],
    generatedAt: new Date().toISOString(),
  };
}

export function fallbackImpactMeter(title: string, content: string): {
  overallImpact: number;
  impactLevelLabel: string;
  dimensions: { name: string; score: number; explanation: string }[];
  affectedCommunities: string[];
  followUpAngles: string[];
} {
  const text = `${title} ${content}`;
  const hasEconomy = /اقتصاد|طاقة|موانئ|مصارف|استثمار|تجارة/.test(text);
  const hasLocal = /الرياض|جدة|مكة|جازان|محلية|خدمات|مواطن/.test(text);
  const overall = hasEconomy && hasLocal ? 86 : 79;

  return {
    overallImpact: overall,
    impactLevelLabel: overall >= 85 ? 'أثر مجتمعي وخدمي مرتفع' : 'أثر عام ملموس',
    dimensions: [
      {
        name: 'الأثر الخدمي المباشر على المواطن',
        score: hasLocal ? 88 : 76,
        explanation: 'يرتبط الخبر باهتمامات يومية ومشاريع تنعكس على جودة الحياة والخدمات.',
      },
      {
        name: 'الأثر الاقتصادي والتنموي',
        score: hasEconomy ? 90 : 74,
        explanation: 'يتضمن مؤشرات على الاستثمار وكفاءة البنية التحتية وفرص العمل.',
      },
      {
        name: 'الاستدامة والمتابعة المستقبلية',
        score: 81,
        explanation: 'يمثل موضوعاً قابلاً للتطور والمتابعة عبر تقارير دورية لاحقة.',
      },
    ],
    affectedCommunities: ['المواطنون والمقيمون', 'قطاع الأعمال والمستثمرون', 'الجهات الخدمية والبلدية'],
    followUpAngles: [
      'متابعة جدول التنفيذ الزمني خلال الربع القادم بالأرقام الرسمية.',
      'استطلاع آراء المستفيدين والمختصين حول الأثر الميداني المباشر.',
    ],
  };
}

export function fallbackWriterCoach(writerName: string, sampleTitle: string): {
  strengths: string[];
  growthAreas: string[];
  metrics: { label: string; score: number }[];
  coachingTip: string;
} {
  const wordCount = sampleTitle.trim().split(/\s+/).length;
  const titleScore = wordCount >= 6 && wordCount <= 16 ? 89 : 78;
  return {
    strengths: [
      `وضوح الفكرة المحورية في العنوان (${wordCount} كلمات) وتوازن الطرح التحريري.`,
      'استخدام لغة عربية فصحى رصينة تتسق مع هوية صحيفة الحقيقة الإلكترونية.',
    ],
    growthAreas: [
      'تضمين رقم أو مؤشر إحصائي محدد في الفقرة الأولى لتعزيز الإقناع.',
      'إضافة اقتباس مباشر من مصدر مختص لرفع الحيوية الصحافية للنص.',
    ],
    metrics: [
      { label: 'قوة العنوان وجاذبيته', score: titleScore },
      { label: 'الوضوح اللغوي والسبك', score: 86 },
      { label: 'عمق السياق والمعلومات', score: 82 },
      { label: 'قابلية التفاعل والمشاركة', score: 84 },
    ],
    coachingTip: `توجيه تحريري لـ ${writerName || 'المحرر'}: ابدأ دائماً بأهم حقيقة ملموسة للقارئ في السطر الأول، ثم ابنِ السياق والأرقام في الفقرات التالية بفقرات قصيرة سهلة المسح البصري.`,
  };
}

export function fallbackIdeasBox(title: string, details: string, city: string): {
  recommendedSection: string;
  editorialAngle: string;
  priorityLabel: string;
  interviewQuestions: string[];
} {
  const combined = `${title} ${details}`;
  let recommendedSection = 'أخبار محلية';
  if (/اقتصاد|سوق|تجارة|بنك|شركة|استثمار/.test(combined)) recommendedSection = 'الاقتصاد';
  else if (/تقنية|ذكاء|تطبيق|رقمي|إنترنت/.test(combined)) recommendedSection = 'علوم وتقنية';
  else if (/صحة|مستشفى|طب|علاج/.test(combined)) recommendedSection = 'صحية';
  else if (/سياحة|تراث|ثقافة|مهرجان/.test(combined)) recommendedSection = 'سياحة';
  else if (/رياضة|ملعب|كرة|دوري/.test(combined)) recommendedSection = 'الرياضة';

  return {
    recommendedSection,
    editorialAngle: `تغطية ميدانية في ${city || 'المملكة'} تركّز على الأثر العملي للفكرة وتجمع بين شهادات الجمهور وردود الجهات المعنية.`,
    priorityLabel: details.length > 90 ? 'أولوية مرتفعة' : 'أولوية متوسطة',
    interviewQuestions: [
      'ما أبرز التحدي الذي تعالجه هذه المبادرة أو القضية على أرض الواقع؟',
      'ما الخطوات القادمة المتوقعة من الجهات المختصة خلال الأشهر المقبلة؟',
    ],
  };
}

export function fallbackLivingArchive(title: string, content: string): {
  updatedHeadline: string;
  freshAngleBrief: string;
  xThread: string[];
  podcastScript: string;
  thenVsNowCard: string;
} {
  const snippet = content.slice(0, 160).trim();
  return {
    updatedHeadline: `إعادة قراءة: أين وصل ملف «${title.slice(0, 65)}» اليوم؟`,
    freshAngleBrief:
      'يمكن إعادة توظيف هذا المحتوى الأرشيفي القيّم عبر ربطه بالتطورات الراهنة ومقارنة ما تحقق فعلياً منذ تاريخ نشره الأول.',
    xThread: [
      `1/4 من أرشيف صحيفة الحقيقة (@Al_hqyqa): نعود اليوم لملف مهم بعنوان «${title.slice(0, 90)}».`,
      `2/4 خلاصة ما وثّقناه سابقاً: ${snippet}...`,
      '3/4 لماذا يهمنا هذا الملف اليوم؟ لأن مؤشراته ما زالت تشكّل فارقاً ملموساً في المشهد المحلي والاقتصادي.',
      '4/4 شاركونا رأيكم: ما أبرز تحول لمستموه في هذا الملف حتى اليوم؟ #صحيفة_الحقيقة',
    ],
    podcastScript: `أهلاً بكم في فقرة الأرشيف الحي من بودكاست صحيفة الحقيقة. نفتح اليوم ملفاً قيّماً بعنوان: ${title}. حين نُشر هذا التقرير لأول مرة، لفت الأنظار إلى تحول مهم، واليوم نعيد قراءته لنرى كيف انعكست مخرجاته على أرض الواقع.`,
    thenVsNowCard: `بالأمس: كان التركيز على إطلاق المبادرة وبناء الإطار الأولي.\nاليوم: انتقل الملف إلى مرحلة قياس الأثر الفعلي وتوسيع نطاق المستفيدين.`,
  };
}

export function fallbackAdaptiveHeadlines(
  items: { id: string; title: string; subtitle: string }[],
  persona: string
): { adapted: { id: string; adaptedTitle: string; whyItMatters: string }[] } {
  const shortLens = persona.split('(')[0].trim();
  return {
    adapted: items.map((item) => ({
      id: item.id,
      adaptedTitle: `${shortLens}: ${item.title}`,
      whyItMatters: `صيغ هذا العنوان لإبراز الزاوية الأقرب لاهتمامك في «${shortLens}» دون المساس بدقة الوقائع الأصلية.`,
    })),
  };
}

export function fallbackAudioBriefScript(
  headlines: { title: string; categoryLabel: string; subtitle: string }[]
): { script: string; audioBase64: string; mimeType: string; browserSpeechOnly: boolean } {
  const lines = headlines
    .slice(0, 5)
    .map((h, i) => `في الخبر ${i + 1} ضمن قسم ${h.categoryLabel}: ${h.title}.`)
    .join(' ');
  const script = `أهلاً بكم في الموجز الصوتي اليومي من صحيفة الحقيقة الإلكترونية، حيث تكون الحقيقة نكون. ${lines} كانت هذه أبرز عناوين اليوم، نلقاكم في نشرات قادمة.`;
  return {
    script,
    audioBase64: '',
    mimeType: 'audio/wav',
    browserSpeechOnly: true,
  };
}

export function fallbackSourceBot(title: string): {
  annotatedSummary: string;
  sources: GroundingSource[];
  generatedAt: string;
} {
  return {
    annotatedSummary: `توثيق المراجع المقترحة للخبر «${title}»:
[1] البوابة الرسمية لصحيفة الحقيقة الإلكترونية (alhqyq.com) — المصدر الناشر للتغطية الأساسية.
[2] وكالة الأنباء السعودية (واس) — المرجع الرسمي للبيانات والأوامر والقرارات الوطنية.
[3] المنصة الوطنية الموحدة (GOV.SA) — مرجع الأنظمة والخدمات الحكومية ذات الصلة.`,
    sources: [
      { title: 'صحيفة الحقيقة الإلكترونية (alhqyq.com)', uri: 'https://alhqyq.com' },
      { title: 'وكالة الأنباء السعودية (واس)', uri: 'https://www.spa.gov.sa' },
      { title: 'المنصة الوطنية الموحدة GOV.SA', uri: 'https://www.my.gov.sa' },
    ],
    generatedAt: new Date().toISOString(),
  };
}
