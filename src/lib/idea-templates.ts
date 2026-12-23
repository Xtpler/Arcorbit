export const knownIdeaCategoryIds = [
  'store',
  'restaurant',
  'clinic',
  'corporate',
  'education',
  'booking',
  'real-estate',
  'games',
  'portfolio',
] as const

export type KnownIdeaCategoryId = (typeof knownIdeaCategoryIds)[number]

export const ideaCategoryIds = [...knownIdeaCategoryIds, 'other'] as const

export type IdeaCategoryId = (typeof ideaCategoryIds)[number]

/**
 * Keyword rules used by the local matcher. Every term is normalised with
 * normalizeIdeaText before matching, so Arabic spelling variants and Latin
 * punctuation/diacritics can be listed naturally here.
 */
const categoryKeywords: Record<IdeaCategoryId, readonly string[]> = {
  store: [
    'متجر',
    'متاجر',
    'متجر الكتروني',
    'متاجر الكترونية',
    'تجارة الكترونية',
    'تجارة الكترونيه',
    'تسوق',
    'تسوق اونلاين',
    'سوق الكتروني',
    'اونلاين شوب',
    'ملابس',
    'أزياء',
    'ازياء',
    'عطور',
    'أحذية',
    'احذية',
    'اكسسوارات',
    'الكترونيات',
    'منتجات',
    'بقالة',
    'سوبرماركت',
    'هايبر ماركت',
    'سلة تسوق',
    'سلة التسوق',
    'بيع منتجات',
    'شراء اونلاين',
    'طلبات اونلاين',
    'store',
    'stores',
    'storefront',
    'shop',
    'shops',
    'shopping',
    'ecommerce',
    'e-commerce',
    'e commerce',
    'online store',
    'online shop',
    'webshop',
    'web shop',
    'retail',
    'boutique',
    'clothing',
    'fashion',
    'apparel',
    'accessories',
    'perfume',
    'perfumes',
    'shoes',
    'electronics',
    'products',
    'product store',
    'supermarket',
    'grocery',
    'grocery store',
    'cart',
    'checkout',
    'dropshipping',
    'merch',
    'merchandise',
  ],
  restaurant: [
    'مطعم',
    'مطاعم',
    'مقهى',
    'مقاهي',
    'كافيه',
    'كوفي',
    'قهوة',
    'قهوة مختصة',
    'قهوه مختصه',
    'طعام',
    'وجبات',
    'وجبة',
    'برجر',
    'بيتزا',
    'حلويات',
    'مخبز',
    'مأكولات',
    'ماكولات',
    'فاست فود',
    'شاورما',
    'كباب',
    'فطور',
    'افطار',
    'عشاء',
    'غداء',
    'عصائر',
    'ايس كريم',
    'حجز طاولة',
    'حجز طاوله',
    'طاولات',
    'رستوران',
    'كافتيريا',
    'بيسترو',
    'شاي',
    'restaurant',
    'restaurants',
    'cafe',
    'cafes',
    'coffee',
    'coffee shop',
    'coffeehouse',
    'bakery',
    'burger',
    'burgers',
    'pizza',
    'dining',
    'bistro',
    'food',
    'menu',
    'kitchen',
    'seafood',
    'fast food',
    'shawarma',
    'kebab',
    'breakfast',
    'brunch',
    'lunch',
    'dinner',
    'dessert',
    'desserts',
    'ice cream',
    'juice',
    'juices',
    'tea',
    'cafeteria',
    'eatery',
    'table reservation',
    'restaurant booking',
    'restaurant booking app',
    'restaurant reservation',
    'cafe booking',
    'reserve a table',
    'food truck',
    'catering',
  ],
  clinic: [
    'عيادة',
    'عيادات',
    'عيادة اسنان',
    'عياده اسنان',
    'طبيب',
    'أطباء',
    'اطباء',
    'دكتور',
    'دكاترة',
    'أسنان',
    'اسنان',
    'صحة',
    'صحي',
    'صحية',
    'رعاية صحية',
    'رعايه صحيه',
    'علاج',
    'علاج طبيعي',
    'مستشفى',
    'مستوصف',
    'صيدلية',
    'تحاليل',
    'مختبر',
    'مختبرات',
    'جلدية',
    'أطفال',
    'اطفال',
    'نفسي',
    'فيزيائي',
    'تمريض',
    'حجز عيادة',
    'حجز عياده',
    'حجز عيادات',
    'حجز موعد عيادة',
    'حجز موعد عياده',
    'حجز موعد في عيادة',
    'حجز موعد في عياده',
    'موعد عيادة',
    'موعد عياده',
    'موعد في عيادة',
    'موعد في عياده',
    'نظام حجز عيادات',
    'تطبيق حجز عيادات',
    'عيادة تجميل',
    'عياده تجميل',
    'clinic',
    'clinics',
    'medical',
    'healthcare',
    'health care',
    'health',
    'doctor',
    'doctors',
    'dental',
    'dentist',
    'hospital',
    'pediatric',
    'pediatrics',
    'dermatology',
    'therapy',
    'physiotherapy',
    'physical therapy',
    'laboratory',
    'lab',
    'pharmacy',
    'nursing',
    'checkup',
    'checkups',
    'medical appointment',
    'clinic appointment',
    'doctor appointment',
    'clinic booking',
    'clinic booking app',
    'clinic booking system',
    'booking app for clinic',
    'booking app for clinics',
    'booking a clinic',
    'book a clinic',
    'medical booking',
    'doctor booking',
    'medical center',
    'cosmetic clinic',
  ],
  corporate: [
    'شركة',
    'شركات',
    'مؤسسة',
    'مؤسسات',
    'موقع شركة',
    'موقع الشركة',
    'موقع مؤسسة',
    'موقع المؤسسة',
    'موقع تعريفي',
    'موقع تعريفي للشركة',
    'بروفايل شركة',
    'بروفايل الشركة',
    'الموقع الرسمي',
    'موقع رسمي',
    'مجموعة شركات',
    'شركة قابضة',
    'قابضة',
    'هولدنج',
    'استشارات',
    'مكتب محاماة',
    'مكتب محاسبة',
    'خدمات الشركات',
    'تعريف بالشركة',
    'صفحة الشركة',
    'corporate',
    'corporate site',
    'corporate website',
    'company',
    'companies',
    'company website',
    'company site',
    'company profile',
    'business website',
    'business site',
    'enterprise',
    'enterprise website',
    'enterprise site',
    'agency',
    'agency website',
    'firm',
    'law firm',
    'accounting firm',
    'consulting firm',
    'consulting',
    'consultancy',
    'holding',
    'holding company',
    'official website',
    'about us',
    'our services',
    'organization',
    'organisation',
    'institution',
    'b2b website',
  ],
  education: [
    'تعليم',
    'تعليمي',
    'تعليمية',
    'منصة تعليمية',
    'منصه تعليميه',
    'تعليم عن بعد',
    'كورس',
    'كورسات',
    'دورة',
    'دورات',
    'مدرسة',
    'مدارس',
    'جامعة',
    'جامعات',
    'كلية',
    'كليات',
    'طلاب',
    'طالب',
    'معلم',
    'معلمة',
    'تدريب',
    'أكاديمية',
    'اكاديمية',
    'دروس',
    'دروس خصوصية',
    'محاضرات',
    'اختبارات',
    'منهج',
    'مناهج',
    'تعلم',
    'حضانة',
    'روضة',
    'رياض اطفال',
    'شهادة',
    'شهادات',
    'education',
    'educational',
    'learning',
    'e learning',
    'elearning',
    'online learning',
    'course',
    'courses',
    'school',
    'schools',
    'university',
    'universities',
    'college',
    'colleges',
    'students',
    'student',
    'teacher',
    'teachers',
    'academy',
    'training',
    'lessons',
    'lesson',
    'lms',
    'tutorial',
    'tutorials',
    'classroom',
    'exam',
    'exams',
    'quiz',
    'quizzes',
    'kindergarten',
    'nursery',
    'tutoring',
    'curriculum',
    'bootcamp',
  ],
  booking: [
    'حجز',
    'حجوزات',
    'حجز موعد',
    'حجز مواعيد',
    'نظام حجز',
    'منصة حجز',
    'موقع حجز',
    'موعد',
    'مواعيد',
    'جدولة',
    'جدوله',
    'تقويم',
    'مواعيد متاحة',
    'حجز فنادق',
    'حجز طيران',
    'حجز تذاكر',
    'حجز سيارة',
    'حجز قاعة',
    'حجز خدمة',
    'صالون',
    'حلاق',
    'سبا',
    'فندق',
    'فنادق',
    'شاليه',
    'شاليهات',
    'رحلات',
    'طيران',
    'تذاكر',
    'تأجير سيارات',
    'قاعة',
    'قاعات',
    'مناسبات',
    'مغسلة',
    'ورشة',
    'صيانة',
    'booking',
    'bookings',
    'reservation',
    'reservations',
    'appointment',
    'appointments',
    'scheduling',
    'scheduler',
    'calendar',
    'availability',
    'time slot',
    'time slots',
    'reserve',
    'booking system',
    'booking platform',
    'booking app',
    'hotel booking',
    'flight booking',
    'ticket booking',
    'event booking',
    'salon',
    'barber',
    'spa',
    'hotel',
    'hotels',
    'resort',
    'chalet',
    'car rental',
    'rent a car',
    'venue',
    'venues',
    'class booking',
    'table booking',
    'service booking',
    'schedule appointment',
    'book now',
  ],
  'real-estate': [
    'عقار',
    'عقارات',
    'عقاري',
    'عقارية',
    'املاك',
    'أملاك',
    'وسيط عقاري',
    'تسويق عقاري',
    'شركة عقارية',
    'شقق',
    'شقة',
    'فلل',
    'فيلا',
    'منازل',
    'بيوت',
    'اراضي',
    'أراضي',
    'ايجار',
    'إيجار',
    'بيع عقار',
    'ايجار عقار',
    'عروض عقارية',
    'مشاريع عقارية',
    'real estate',
    'realty',
    'property',
    'properties',
    'property listing',
    'property listings',
    'real estate listings',
    'apartments',
    'apartment',
    'villas',
    'villa',
    'houses',
    'housing',
    'land for sale',
    'rent property',
    'rental',
    'rentals',
    'brokerage',
    'realtor',
    'realtors',
    'real estate agency',
    'real estate developer',
  ],
  games: [
    'ألعاب',
    'العاب',
    'لعبة',
    'لعبه',
    'العاب فيديو',
    'ألعاب فيديو',
    'فيديو جيمز',
    'جيمنج',
    'جيمينج',
    'قيمنج',
    'قيمينج',
    'جيمر',
    'جيمرز',
    'بلايستيشن',
    'بلاي ستيشن',
    'اكس بوكس',
    'إكس بوكس',
    'اكسبوكس',
    'نينتندو',
    'اركيد',
    'ترفيه',
    'ترفيهي',
    'مسابقات',
    'تحديات',
    'ألغاز',
    'الغاز',
    'لغز',
    'العاب ذكاء',
    'العاب لوحية',
    'العاب ورق',
    'شطرنج',
    'سينما',
    'أفلام',
    'افلام',
    'فيلم',
    'مسلسلات',
    'بث مباشر',
    'محتوى ترفيهي',
    'منصة العاب',
    'منصه العاب',
    'متجر العاب',
    'تحميل العاب',
    'لعبة اونلاين',
    'لعبه اونلاين',
    'game',
    'games',
    'gaming',
    'gamer',
    'gamers',
    'gamedev',
    'game dev',
    'game development',
    'game app',
    'game store',
    'video game',
    'video games',
    'videogame',
    'videogames',
    'playstation',
    'xbox',
    'nintendo',
    'arcade',
    'esports',
    'e sports',
    'console',
    'entertainment',
    'streaming',
    'streaming platform',
    'movies',
    'movie',
    'cinema',
    'film',
    'films',
    'series',
    'tv shows',
    'quiz game',
    'trivia',
    'trivia game',
    'puzzle',
    'puzzles',
    'board game',
    'board games',
    'card game',
    'card games',
    'chess',
    'online games',
    'mobile game',
    'mobile games',
    'multiplayer',
    'leaderboard',
    'leaderboards',
    'fun platform',
  ],
  portfolio: [
    'بورتفوليو',
    'بورتفوليوه',
    'معرض أعمال',
    'معرض اعمال',
    'معرض اعمالي',
    'أعمالي',
    'اعمالي',
    'سيرة ذاتية',
    'سيره ذاتيه',
    'سيرة',
    'مصمم',
    'مصممة',
    'مصور',
    'مصورة',
    'فنان',
    'فنانة',
    'موقع شخصي',
    'صفحة شخصية',
    'اعمال شخصية',
    'عرض اعمال',
    'معرض صور',
    'مدونة شخصية',
    'فريلانس',
    'مستقل',
    'عمل حر',
    'portfolio',
    'portfolios',
    'personal website',
    'personal site',
    'personal portfolio',
    'personal page',
    'designer',
    'designers',
    'photographer',
    'photographers',
    'artist',
    'artists',
    'illustrator',
    'resume',
    'cv',
    'showcase',
    'freelance',
    'freelancer',
    'my work',
    'my projects',
    'my portfolio',
    'creative portfolio',
    'photo gallery',
    'gallery',
    'blog',
    'personal blog',
  ],
  other: [],
}

const ARABIC_DIACRITICS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const LATIN_COMBINING_MARKS = /[\u0300-\u036f]/g

/**
 * Normalises Arabic and English text before keyword matching: strips Arabic
 * diacritics/tatweel and Latin accents, unifies Arabic letter variants
 * (alef/yaa/taa marbuta/hamza), lowercases Latin and turns punctuation into
 * spaces so phrases such as "e-commerce" and "e commerce" match equally.
 */
export function normalizeIdeaText(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replace(ARABIC_DIACRITICS, '')
    .replace(LATIN_COMBINING_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ک]/g, 'ك')
    .replace(/[یى]/g, 'ي')
    .replace(/[ھہ]/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export const IDEA_DISPLAY_MAX_LENGTH = 120

function isInvisibleControl(codePoint: number): boolean {
  return (
    codePoint <= 31 ||
    (codePoint >= 127 && codePoint <= 159) ||
    (codePoint >= 0x202a && codePoint <= 0x202e) ||
    (codePoint >= 0x2066 && codePoint <= 0x2069)
  )
}

/** Produces a bounded, single-line, control-character-free idea label for UI text. */
export function sanitizeIdeaDisplay(value: string): string {
  const clean = Array.from(value.normalize('NFKC'))
    .map((character) => {
      const codePoint = character.codePointAt(0) ?? 0
      if (isInvisibleControl(codePoint)) return codePoint <= 31 || (codePoint >= 127 && codePoint <= 159) ? ' ' : ''
      return character
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
  const characters = Array.from(clean)
  if (characters.length <= IDEA_DISPLAY_MAX_LENGTH) return clean
  return `${characters.slice(0, IDEA_DISPLAY_MAX_LENGTH).join('').trimEnd()}…`
}

/** Single words that only suggest a category when paired with more context. */
const GENERIC_KEYWORDS = new Set(
  [
    'corporate',
    'company',
    'companies',
    'enterprise',
    'agency',
    'firm',
    'consulting',
    'consultancy',
    'holding',
    'organization',
    'organisation',
    'institution',
    'شركة',
    'شركات',
    'مؤسسة',
    'مؤسسات',
    'قابضة',
    'هولدنج',
    'استشارات',
  ].map(normalizeIdeaText),
)

const MIN_CONFIDENCE_SCORE = 3

/**
 * Cross-industry capability or presentation words. They still help a category
 * win when nothing more specific is present, but a concrete industry keyword
 * (clinic, restaurant, store, hotel…) must outrank them.
 */
const GENERIC_EVIDENCE_KEYWORDS = new Set(
  [
    // Booking capability
    'حجز',
    'حجوزات',
    'حجز موعد',
    'حجز مواعيد',
    'نظام حجز',
    'منصة حجز',
    'موقع حجز',
    'موعد',
    'مواعيد',
    'جدولة',
    'تقويم',
    'مواعيد متاحة',
    'حجز خدمة',
    'booking',
    'bookings',
    'reservation',
    'reservations',
    'appointment',
    'appointments',
    'scheduling',
    'scheduler',
    'calendar',
    'availability',
    'time slot',
    'time slots',
    'reserve',
    'booking system',
    'booking platform',
    'booking app',
    'table booking',
    'class booking',
    'service booking',
    'schedule appointment',
    'book now',
    // Generic website wording
    'official website',
    'about us',
    'our services',
    'الموقع الرسمي',
    'موقع رسمي',
    'موقع تعريفي',
    // Broad content words
    'gallery',
    'photo gallery',
    'blog',
    'showcase',
    'معرض صور',
  ].map(normalizeIdeaText),
)

interface NormalizedKeyword {
  term: string
  weight: number
  latinWord: boolean
}

function keywordWeight(term: string): number {
  if (term.includes(' ')) return 5
  if (GENERIC_KEYWORDS.has(term)) return 2
  return 3
}

const normalizedKeywords = Object.fromEntries(
  knownIdeaCategoryIds.map((id) => {
    const uniqueTerms = new Set(
      categoryKeywords[id]
        .map((keyword) => normalizeIdeaText(keyword))
        .filter(Boolean),
    )
    const rules: NormalizedKeyword[] = Array.from(uniqueTerms, (term) => ({
      term,
      weight: keywordWeight(term),
      latinWord: /^[a-z0-9]+$/.test(term),
    }))
    return [id, rules]
  }),
) as Record<KnownIdeaCategoryId, NormalizedKeyword[]>

function containsKeyword(
  normalizedText: string,
  rule: NormalizedKeyword,
): boolean {
  if (rule.latinWord) {
    return new RegExp(`(?:^|\\s)${rule.term}(?:$|\\s)`).test(normalizedText)
  }
  return normalizedText.includes(rule.term)
}

interface IdeaCategoryMatchBase {
  score: number
  runnerUpScore: number
  matchedKeywords: string[]
}

export type IdeaCategoryMatch =
  | (IdeaCategoryMatchBase & {
      category: KnownIdeaCategoryId
      confident: true
    })
  | (IdeaCategoryMatchBase & {
      category: 'other'
      confident: false
    })

/**
 * Local, rules-only matcher. A concrete industry match outranks generic
 * capability wording (such as "booking" or "official website"); otherwise the
 * best category must clear the minimum score and beat the runner-up strictly.
 * Anything ambiguous returns `other` so the caller can ask for more context.
 */
export function matchIdeaCategory(input: string): IdeaCategoryMatch {
  const normalized = normalizeIdeaText(input)

  if (normalized.length === 0) {
    return {
      category: 'other',
      confident: false,
      score: 0,
      runnerUpScore: 0,
      matchedKeywords: [],
    }
  }

  const scored = knownIdeaCategoryIds.map((id) => {
    let score = 0
    let concreteScore = 0
    const matchedKeywords: string[] = []

    for (const rule of normalizedKeywords[id]) {
      if (containsKeyword(normalized, rule)) {
        score += rule.weight
        if (!GENERIC_EVIDENCE_KEYWORDS.has(rule.term)) {
          concreteScore += rule.weight
        }
        matchedKeywords.push(rule.term)
      }
    }

    return { id, score, concreteScore, matchedKeywords }
  })

  const concreteRanked = [...scored].sort(
    (left, right) => right.concreteScore - left.concreteScore,
  )
  const bestConcrete = concreteRanked[0]
  const secondConcreteScore = concreteRanked[1]?.concreteScore ?? 0

  if (
    bestConcrete.concreteScore >= MIN_CONFIDENCE_SCORE &&
    bestConcrete.concreteScore > secondConcreteScore
  ) {
    const runnerUpScore = Math.max(
      ...scored
        .filter((entry) => entry.id !== bestConcrete.id)
        .map((entry) => entry.score),
      0,
    )
    return {
      category: bestConcrete.id,
      confident: true,
      score: bestConcrete.score,
      runnerUpScore,
      matchedKeywords: bestConcrete.matchedKeywords,
    }
  }

  const ranked = [...scored].sort((left, right) => right.score - left.score)
  const best = ranked[0]
  const secondScore = ranked[1]?.score ?? 0

  if (best.score >= MIN_CONFIDENCE_SCORE && best.score > secondScore) {
    return {
      category: best.id,
      confident: true,
      score: best.score,
      runnerUpScore: secondScore,
      matchedKeywords: best.matchedKeywords,
    }
  }

  return {
    category: 'other',
    confident: false,
    score: best.score,
    runnerUpScore: secondScore,
    matchedKeywords: [],
  }
}

/**
 * Provider seam for a future AI-backed matcher (for example an Edge Function
 * configured through environment variables to use Gemini's free tier). The
 * app currently resolves everything locally and makes no external calls.
 */
export type IdeaCategoryMatcher = (
  input: string,
) => IdeaCategoryMatch | Promise<IdeaCategoryMatch>

export const keywordIdeaCategoryMatcher: IdeaCategoryMatcher = (input) =>
  matchIdeaCategory(input)

export async function resolveIdeaCategory(
  input: string,
  matcher: IdeaCategoryMatcher = keywordIdeaCategoryMatcher,
): Promise<IdeaCategoryMatch> {
  try {
    return await matcher(input)
  } catch {
    return matchIdeaCategory(input)
  }
}
