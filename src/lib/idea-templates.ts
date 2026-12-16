export const ideaTemplateIds = [
  'restaurant',
  'store',
  'clinic',
  'portfolio',
  'education',
  'business',
] as const

export type IdeaTemplateId = (typeof ideaTemplateIds)[number]

/**
 * Keyword-only matching. Each keyword list mixes Arabic and English so the
 * same idea works in both languages.
 */
const templateKeywords: Record<IdeaTemplateId, readonly string[]> = {
  restaurant: [
    'مطعم',
    'مطاعم',
    'مقهى',
    'مقاهي',
    'كافيه',
    'كوفي',
    'قهوة',
    'طعام',
    'وجبات',
    'وجبة',
    'برجر',
    'بيتزا',
    'حلويات',
    'مخبز',
    'مأكولات',
    'restaurant',
    'restaurants',
    'cafe',
    'coffee',
    'food',
    'burger',
    'pizza',
    'bakery',
    'dining',
    'menu',
    'bistro',
  ],
  store: [
    'متجر',
    'متاجر',
    'ملابس',
    'أزياء',
    'ازياء',
    'تسوق',
    'بيع',
    'منتجات',
    'عطور',
    'أحذية',
    'احذية',
    'إلكتروني',
    'الكتروني',
    'store',
    'shop',
    'shopping',
    'ecommerce',
    'e-commerce',
    'clothing',
    'fashion',
    'boutique',
    'retail',
    'products',
    'apparel',
  ],
  clinic: [
    'عيادة',
    'عيادات',
    'مواعيد',
    'موعد',
    'حجز',
    'طبيب',
    'أطباء',
    'اطباء',
    'أسنان',
    'اسنان',
    'صحة',
    'صحي',
    'علاج',
    'مستشفى',
    'مستوصف',
    'clinic',
    'booking',
    'appointment',
    'appointments',
    'doctor',
    'dental',
    'dentist',
    'health',
    'medical',
    'hospital',
    'schedule',
  ],
  portfolio: [
    'بورتفوليو',
    'معرض أعمال',
    'معرض اعمال',
    'أعمالي',
    'اعمالي',
    'سيرة',
    'سيره',
    'مصمم',
    'مصممة',
    'مصور',
    'مصورة',
    'فنان',
    'فنانة',
    'شخصي',
    'شخصية',
    'portfolio',
    'personal',
    'designer',
    'photographer',
    'artist',
    'resume',
    'cv',
    'showcase',
    'freelance',
  ],
  education: [
    'تعليم',
    'تعليمي',
    'تعليمية',
    'منصة تعليمية',
    'كورس',
    'كورسات',
    'دورة',
    'دورات',
    'مدرسة',
    'مدرسه',
    'طلاب',
    'طالب',
    'معلم',
    'معلمة',
    'تدريب',
    'أكاديمية',
    'اكاديمية',
    'دروس',
    'education',
    'educational',
    'learning',
    'course',
    'courses',
    'school',
    'students',
    'teacher',
    'academy',
    'training',
    'lessons',
    'lms',
    'tutorial',
  ],
  business: [
    'شركة',
    'شركه',
    'مؤسسة',
    'مؤسسه',
    'تطبيق',
    'نظام',
    'لوحة تحكم',
    'لوحه تحكم',
    'إدارة',
    'ادارة',
    'خدمة',
    'خدمات',
    'منتج',
    'عملاء',
    'مشروع',
    'business',
    'company',
    'startup',
    'app',
    'application',
    'platform',
    'dashboard',
    'system',
    'service',
    'saas',
    'portal',
    'crm',
    'management',
  ],
}

const ARABIC_DIACRITICS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g

/**
 * Normalises Arabic and English text so simple `includes` matching is stable:
 * strips diacritics and tatweel, unifies alef/yaa forms and lowercases Latin.
 */
export function normalizeIdeaText(value: string): string {
  return value
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
}

const normalizedKeywords = Object.fromEntries(
  ideaTemplateIds.map((id) => [
    id,
    templateKeywords[id].map((keyword) => normalizeIdeaText(keyword)),
  ]),
) as Record<IdeaTemplateId, string[]>

export interface IdeaTemplateMatch {
  id: IdeaTemplateId
  score: number
}

/**
 * Scores every template by the keywords present in the idea and returns the
 * strongest one. Generic business/product is the fallback.
 */
export function matchIdeaTemplate(input: string): IdeaTemplateId {
  const normalized = normalizeIdeaText(input)

  if (normalized.length === 0) {
    return 'business'
  }

  let bestId: IdeaTemplateId = 'business'
  let bestScore = 0

  for (const id of ideaTemplateIds) {
    let score = 0

    for (const keyword of normalizedKeywords[id]) {
      if (keyword.length > 0 && normalized.includes(keyword)) {
        score += keyword.length >= 5 ? 3 : 2
      }
    }

    if (score > bestScore) {
      bestScore = score
      bestId = id
    }
  }

  return bestId
}
