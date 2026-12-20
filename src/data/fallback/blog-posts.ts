import type { ContentEntry } from '@/lib/content'

const publishedAt = '2026-11-18T09:00:00.000Z'

export const fallbackBlogPosts: ContentEntry[] = [
  {
    id: 'fallback-cost-of-a-digital-product',
    slug: 'cost-of-building-a-website-or-app',
    title_ar: 'كم تكلفة بناء موقع أو تطبيق؟ وكيف نحدد السعر',
    title_en: 'What does a website or app cost, and how is the price set?',
    description_ar: 'شرح عملي للعوامل التي تغيّر تكلفة المشروع وكيف تحصل على تقدير موثوق.',
    description_en: 'A practical guide to the decisions that shape a project estimate and make it dependable.',
    excerpt_ar: 'لا يبدأ التقدير من قائمة أسعار؛ بل من النطاق والقرارات والمخاطر التي يتطلبها المنتج.',
    excerpt_en: 'A useful estimate starts with scope, decisions and delivery risks—not a generic price list.',
    content_ar: `## لماذا لا يوجد سعر واحد؟

يتغير سعر الموقع أو التطبيق بحسب ما يجب أن يفعله، ومن سيستخدمه، وما يحتاجه فريقك بعد الإطلاق. صفحة تعريفية لا تشبه منصة فيها حسابات وصلاحيات ومدفوعات وتقارير. تقدير مشروعين من كلمة «تطبيق» فقط يخفي الفروق التي تحدد الجهد الحقيقي.

التقدير المسؤول يبدأ بفهم النتيجة المطلوبة، لا باختيار رقم جذاب. عندما يكون النطاق مجهولًا، يكون السعر الثابت المبكر مجرد تخمين قد يتحول لاحقًا إلى تغييرات أو تنازلات عن الجودة.

## العوامل التي تحرّك التكلفة

أول عامل هو النطاق: عدد الصفحات أو الشاشات، وحالات الاستخدام، والأدوار، والتدفقات البديلة. يضاف إليه المحتوى واللغات، وحاجة المستخدم إلى لوحة إدارة، والبحث، والتقارير، والإشعارات. كل وظيفة لها واجهات وحالات خطأ واختبارات، وليست زرًا منفصلًا فقط.

ثانيًا، تؤثر التكاملات والبيانات في العمل. بوابة دفع أو خدمة خارجية قد تتطلب حسابات واعتمادات واختبارات وتعاملاً مع حالات فشل. نقل بيانات قديمة أو بناء صلاحيات دقيقة يضيفان قرارات ومخاطر يجب اكتشافها مبكرًا.

ثالثًا، تؤثر الجودة المطلوبة والقيود: دعم الأجهزة، وإمكانية الوصول، والأداء، والأمان، والامتثال، وحجم الاستخدام المتوقع. كما أن جاهزية المحتوى والهوية والقرارات تقلل إعادة العمل، بينما الغموض والتغييرات المتكررة يزيدانها.

## كيف نصل إلى تقدير قابل للاعتماد؟

ابدأ بوصف المشكلة والمستخدمين والنتيجة التي ستثبت النجاح. رتّب الميزات إلى «ضروري للإطلاق» و«يمكن أن ينتظر»، وحدد ما لن يدخل في النسخة الأولى. أضف أمثلة أو مراجع واشرح ما يعجبك فيها تحديدًا.

بعدها تُرسم الرحلات الأساسية وتُراجع المتطلبات الفنية والتكاملات. يوضح التقدير الجيد الافتراضات والمخرجات والمراحل وما يحتاج إلى قرار، بدل رقم منفصل عن نطاقه. اطلب أن يبين العرض ما هو مشمول وما الذي يعد تغييرًا.

## تقليل التكلفة دون إضعاف المنتج

ابدأ بنسخة صغيرة تحل المسار الأهم كاملًا، لا بنصف كل ميزة. استخدم أدوات مناسبة ومثبتة بدل بناء أجزاء لا تميز المنتج. جهّز المحتوى وقرارات العمل مبكرًا، واطلب مراجعات قصيرة ومنتظمة. تقسيم الإطلاق إلى مراحل يسمح بالتعلم قبل الاستثمار في وظائف قليلة الاستخدام.

لا تختزل الاختبار أو الأمان أو سهولة الاستخدام لتقليل الرقم؛ فإصلاح الأعطال بعد الإطلاق قد يكلف أكثر. ابحث عن نطاق واضح وقابل للقياس، مع مساحة تحسين متفق عليها.

## الخلاصة

- السعر مرتبط بنطاق محدد وافتراضات مكتوبة.
- عدد الوظائف وحده لا يكفي؛ التكاملات والبيانات والجودة مهمة أيضًا.
- تحديد الأولويات ومراحل الإطلاق يقلل الهدر دون التفريط بالأساسيات.

السعر يُحدد بعد دراسة تفاصيل مشروعك. [ابدأ موجز مشروعك](/start) لنراجع النطاق ونرسل تصورًا واضحًا.`,
    content_en: `## Why there is no single price

The cost of a website or app depends on what it must do, who will use it, and what your team needs after launch. A small informational site is different from a platform with accounts, permissions, payments and reporting. Estimating both from the word “app” hides the differences that determine real effort.

A responsible estimate begins with the outcome, not an attractive number. When scope is unknown, an early fixed price is only a guess; later it can turn into change requests or quality compromises.

## What changes the cost

First is scope: pages or screens, user journeys, roles and alternate states. Content, languages, an admin workspace, search, reporting and notifications also matter. Each feature needs interface states, error handling and testing; it is rarely just one isolated button.

Second, integrations and data shape the work. A payment provider or external service may require accounts, approvals, test scenarios and failure handling. Migrating existing data or defining detailed permissions adds decisions and risks that should be discovered early.

Third are quality requirements and constraints: device support, accessibility, performance, security, compliance and expected usage. Ready content and timely decisions reduce rework; ambiguity and repeated changes increase it.

## How to get a dependable estimate

Describe the problem, users and outcome that will demonstrate success. Sort features into “needed for launch” and “can wait,” and say what is out of scope for the first release. Share examples and explain what you like about them.

Next, map the main journeys and review technical requirements and integrations. A useful estimate documents assumptions, deliverables, phases and unanswered questions instead of presenting a number detached from scope. Ask what is included and what counts as a change.

## Reduce cost without weakening the product

Release a small version that completes the most important journey instead of half-building every feature. Choose proven tools that fit the product rather than custom-building undifferentiated parts. Prepare content and business decisions early, and schedule short reviews. Phased delivery lets you learn before investing in rarely used features.

Do not cut testing, security or usability to lower a quote; fixing failures after launch can cost more. Prefer a measurable scope with an agreed path for improvements.

## Key takeaways

- A price belongs to a defined scope and written assumptions.
- Feature count alone is not enough; integrations, data and quality matter.
- Priorities and release phases reduce waste without sacrificing essentials.

Your price is set after we review your project details. [Share your project brief](/start) and we will map the scope with you.`,
    published_at: publishedAt,
    reading_time: 5,
    category: 'planning',
    cover_seed: 'estimate-orbit-01',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 1,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
  {
    id: 'fallback-website-or-app',
    slug: 'website-or-mobile-app',
    title_ar: 'موقع أم تطبيق؟ كيف تختار',
    title_en: 'Website or app? A practical way to choose',
    description_ar: 'اختيار القناة المناسبة يبدأ من سلوك المستخدم والمهمة، لا من الموضة.',
    description_en: 'Choose a channel from user behavior and the job to be done, not from trends.',
    excerpt_ar: 'قارن الوصول والتكرار والقدرات المطلوبة قبل أن تقرر بناء موقع أو تطبيق.',
    excerpt_en: 'Compare reach, frequency and required capabilities before choosing a website or app.',
    content_ar: `## ابدأ بالمهمة لا بالمنصة

اسأل ما الذي يحاول المستخدم إنجازه، ومتى يحتاجه، وكم مرة يعود إليه. إذا كان يبحث عن معلومات أو يقارن خيارات أو يرسل طلبًا من رابط، فالموقع غالبًا نقطة بداية جيدة. يعمل عبر المتصفح، يسهل مشاركته، ولا يطلب تثبيتًا.

إذا كانت المهمة متكررة وتعتمد على إشعارات أو استخدام خصائص الجهاز أو تجربة مخصصة محفوظة، فقد يناسبها تطبيق جوال. لكن تكرار الاستخدام وحده لا يبرر التطبيق؛ يجب أن تبرر فائدته التثبيت والتحديث والصيانة.

## متى يكون الموقع أفضل؟

المواقع مناسبة للاكتشاف من البحث والروابط، وللخدمات التي يجب أن تعمل على شاشات مختلفة. يمكن بناء تدفق حجز أو متجر أو مساحة مستخدم عبر الويب، مع تطوير تدريجي دون مطالبة المستخدم بتنزيل شيء.

تحقق من تجربة الهاتف مبكرًا. بساطة النموذج وسرعة الصفحة ووضوح المحتوى قد تكون أهم من تطبيق مستقل. ويمكن إضافة خصائص شبيهة بالتطبيق تدريجيًا إذا أثبت الاستخدام الحاجة إليها.

## متى يضيف التطبيق قيمة؟

التطبيق ملائم عندما يعود المستخدم كثيرًا، أو يحتاج إلى إشعارات ذات معنى، أو يعمل في ظروف اتصال متغيرة، أو يستفيد من الكاميرا أو الموقع بإذن واضح. هذه أسباب عملية؛ «وجود تطبيق» ليس نتيجة بحد ذاته.

قارن تكلفة التطوير على الأنظمة المختلفة، مراجعات المتاجر، التحديثات، الدعم، واكتساب المستخدمين. تأكد أن لديك خطة لإبقاء التطبيق مفيدًا، لا مجرد إصدار أول.

## هل يجب الاختيار بينهما؟

ليس دائمًا. ابدأ بموقع متجاوب يثبت الطلب ويقدم المسار الأساسي. راقب ما إذا كان المستخدم يعود، وأين يتعثر، وما إذا كانت خاصية جهاز بعينها تحسن النتيجة. حينها يمكن تصميم تطبيق يكمل الموقع بدل تكراره حرفيًا.

حدد مصدر البيانات وتسجيل الدخول وروابط المشاركة من البداية كي لا تتحول القناتان إلى منتجين منفصلين. اجعل لكل قناة دورًا واضحًا، واختبر الانتقال بينها.

## الخلاصة

- الموقع يقلل عائق الوصول ويسهل مشاركة المحتوى.
- التطبيق يستحق الاستثمار حين يقدم قيمة متكررة أو قدرات جهاز أساسية.
- ابدأ بأبسط قناة تحقق النتيجة، ثم دع الاستخدام يوجه التوسع.

إذا بقي الاختيار غير واضح، [أرسل موجز مشروعك](/start) وسنقارن الخيارات معك.`,
    content_en: `## Start with the job, not the platform

Ask what someone is trying to accomplish, when they need it and how often they return. If they need to find information, compare options or submit a request from a link, a website is often a strong first step. It works in a browser, is easy to share and requires no installation.

If the task is frequent and depends on useful notifications, device capabilities or a personalized saved experience, a mobile app may fit. Frequency alone is not enough: the value should justify installation, updates and ongoing maintenance.

## When a website is the better fit

Websites work well for search and shared links, and for services that need to work across screen sizes. A booking flow, store or customer workspace can be built for the web and improved in stages without asking people to download anything.

Test the mobile experience early. A short form, fast page and clear content may matter more than a separate app. Add app-like capabilities gradually if real usage demonstrates the need.

## When an app adds value

An app can make sense when people return often, need meaningful notifications, work with changing connectivity, or rely on camera or location access with clear permission. These are practical reasons; “having an app” is not an outcome.

Compare development across platforms, store reviews, updates, support and user acquisition. Make sure you have a plan to keep the app useful beyond its first release.

## Do you have to choose only one?

Not always. Start with a responsive website that validates demand and completes the main journey. Observe whether people return, where they struggle and whether a device capability improves the outcome. Then an app can complement the website instead of copying it.

Plan shared data, sign-in and links early so the channels do not become disconnected products. Give each channel a clear role and test how users move between them.

## Key takeaways

- A website lowers access friction and makes content easy to share.
- An app earns its cost when repeated use or device capabilities matter.
- Start with the simplest channel that delivers the outcome, then expand from evidence.

Still weighing the options? [Send us your project brief](/start) and we will help compare them.`,
    published_at: publishedAt,
    reading_time: 4,
    category: 'planning',
    cover_seed: 'channel-gate-02',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 2,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
  {
    id: 'fallback-project-brief',
    slug: 'what-a-project-brief-should-include',
    title_ar: 'ما الذي يجب أن يتضمنه طلب المشروع',
    title_en: 'What to include in a useful project brief',
    description_ar: 'موجز جيد يقلل الافتراضات ويجعل العرض والخطوات التالية أكثر دقة.',
    description_en: 'A good brief reduces assumptions and makes the proposal and next steps clearer.',
    excerpt_ar: 'لا تحتاج إلى مواصفات تقنية كاملة؛ اشرح المشكلة والمستخدمين والقيود.',
    excerpt_en: 'You do not need a full technical specification; explain the problem, users and constraints.',
    content_ar: `## ما فائدة الموجز؟

الموجز ليس امتحانًا تقنيًا ولا عقدًا نهائيًا. إنه نقطة بداية مشتركة تساعد على فهم المشكلة والنتيجة المطلوبة. التفاصيل التي لا تعرفها يمكن تدوينها كسؤال مفتوح بدل اختراع إجابة.

كلما شرحت السياق بوضوح، قلّت الافتراضات في التقدير. وهذا يجعل النقاش عن النطاق والمدة والمخاطر أكثر فائدة، حتى لو تغيرت الفكرة لاحقًا.

## اشرح المشكلة والمستخدمين

صف ما يحدث اليوم، وما الذي يصعب على المستخدم، ولماذا تريد تغييره. حدد الفئات الأساسية وما الذي تحاول إنجازه. تجنب وصف الحل فقط؛ فمعرفة المشكلة تسمح بمقارنة حلول أبسط وأكثر ملاءمة.

أضف مؤشرات نجاح يمكن ملاحظتها: تقليل خطوات مهمة، تقليل أخطاء، زيادة إكمال الطلبات، أو تسهيل مهمة فريق. لا يلزم رقم دقيق في البداية؛ المهم أن تكون النتيجة قابلة للنقاش والاختبار.

## حدد النطاق والأولويات

اكتب الوظائف الأساسية والصفحات أو الوحدات المتوقعة. رتبها إلى ضرورية ومهمة لاحقًا، واذكر ما لا تريد بناءه الآن. فكّر في الأدوار والصلاحيات وحالات الخطأ، لا في المسار المثالي فقط.

إن كان لديك منتج قائم، شارك ما يعمل وما يسبب الاحتكاك وما يجب الحفاظ عليه. الروابط المرجعية مفيدة إذا أوضحت الجزء الذي تريد الاستلهام منه، لا أن المنتج كله هو المرجع.

## أضف القيود والقرارات

اذكر الموعد إن كان مرتبطًا بحدث، والميزانية إذا كانت معروفة، والأنظمة التي يجب التكامل معها، ومتطلبات اللغات أو الوصول أو البيانات. وضح من يملك المحتوى ومن يراجع القرارات، ومن سيحدث المنتج بعد التسليم.

لا تخمّن التقنية إذا لم تكن متأكدًا. اشرح القيود والأنظمة الحالية، واترك اختيار الأدوات لتوصية مبنية على الحاجة.

## ما الذي يحدث بعد الإرسال؟

تُراجع المعلومات لتحديد الأسئلة الناقصة، ثم تُناقش الأولويات ويُكتب عرض يوضح النطاق والمخرجات والتقنيات والمدة والسعر. اقرأ الافتراضات والاستثناءات جيدًا قبل الموافقة.

## الخلاصة

- المشكلة والنتيجة أهم من قائمة أمنيات طويلة.
- الأولويات والقيود والمراجع تقلل التخمين.
- اكتب المجهول كسؤال؛ لا تحتاج معرفة كل الإجابات قبل البدء.

استخدم [موجز المشروع](/start) لشرح فكرتك خطوة بخطوة.`,
    content_en: `## What is a brief for?

A brief is not a technical exam or a final contract. It is a shared starting point for understanding the problem and desired outcome. Unknown details can be recorded as open questions instead of guessed answers.

The clearer the context, the fewer assumptions an estimate needs. That makes scope, timing and risk discussions more useful—even if the idea changes later.

## Explain the problem and users

Describe what happens today, what is difficult for the user and why you want to change it. Identify the main user groups and what they are trying to accomplish. Do not describe only a proposed solution; understanding the problem allows simpler alternatives to be considered.

Add observable success signals: fewer steps, fewer errors, more completed requests or an easier team task. You do not need precise targets at the start; the outcome should be discussable and testable.

## Define scope and priorities

List core functions and likely pages or modules. Sort them into essential and later, and say what should not be built now. Consider roles, permissions and error states—not only the ideal path.

For an existing product, share what works, where friction appears and what must remain. References help when you point to the specific quality you admire rather than treating an entire product as a specification.

## Add constraints and decisions

Mention a date if it is tied to an event, a budget if known, systems to integrate with, and language, accessibility or data requirements. Clarify who owns content, who approves decisions and who will update the product after delivery.

Do not guess a technology stack if you are unsure. Explain current systems and constraints, and leave the recommendation to a review of actual needs.

## What happens after submission?

The brief is reviewed to find missing questions. Priorities are discussed, then a proposal documents scope, deliverables, technology, timing and price. Read assumptions and exclusions carefully before agreeing.

## Key takeaways

- The problem and outcome matter more than a long wish list.
- Priorities, constraints and references reduce guesswork.
- Record unknowns as questions; you do not need every answer to begin.

Use the [project brief](/start) to describe your idea step by step.`,
    published_at: publishedAt,
    reading_time: 4,
    category: 'planning',
    cover_seed: 'brief-arc-03',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 3,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
  {
    id: 'fallback-website-security',
    slug: 'protecting-a-website-from-attacks',
    title_ar: 'كيف تحمي موقعك من الاختراق',
    title_en: 'Practical ways to protect a website',
    description_ar: 'أساسيات عملية تقلل المخاطر وتحسن الاستجابة عند وقوع مشكلة.',
    description_en: 'Practical fundamentals that reduce risk and improve incident response.',
    excerpt_ar: 'الحماية عملية مستمرة تشمل التحديث والصلاحيات والنسخ الاحتياطي والمراقبة.',
    excerpt_en: 'Security is an ongoing practice of updates, access control, backups and monitoring.',
    content_ar: `## ابدأ بتقليل سطح الهجوم

أزل الصفحات والحسابات والإضافات التي لا تحتاجها، وحدث إطار العمل والمكتبات والخادم بانتظام. التحديثات تعالج أخطاء معروفة؛ تأجيلها يترك مكونات قديمة مكشوفة. استخدم قائمة بالمكونات والإصدارات لتعرف ما يحتاج إلى متابعة.

لا تضع كلمات المرور أو مفاتيح الخدمات في المستودع أو واجهة المتصفح. خزّن الأسرار في إعدادات الخادم، ودوّرها إذا ظهرت في سجل أو لقطة شاشة أو ملف عام.

## احم الحسابات والبيانات

استخدم كلمات مرور فريدة وطويلة، وفعّل المصادقة متعددة العوامل للحسابات الإدارية. امنح كل مستخدم أقل صلاحيات يحتاجها، وراجع الأدوار دوريًا. احم جلسات الدخول، وحدد محاولات الدخول، ولا تكشف ما إذا كان البريد مسجلًا عند عرض أخطاء المصادقة.

تحقق من المدخلات على الخادم، واستخدم استعلامات مهيأة، وحدد أحجام الطلبات والملفات. في التخزين الخاص، اجعل سياسات الوصول تربط الملف بالمستخدم والمشروع بدل الاعتماد على واجهة مخفية.

## جهز النسخ والمراقبة

النسخ الاحتياطية يجب أن تكون مجدولة ومحمية، والأهم اختبار الاستعادة منها. احتفظ بنسخة منفصلة عن الحساب التشغيلي، وحدد من يستطيع الوصول إليها. النسخة التي لم تُختبر ليست خطة استعادة.

راقب أخطاء الخادم ومحاولات الدخول غير المعتادة وتغييرات الصلاحيات. اجمع الحد الأدنى الضروري من السجلات، واحذف منها الأسرار والبيانات الشخصية. حدد إجراءً واضحًا للإبلاغ والاحتواء والاستعادة.

## خطط للاستجابة

اعرف من يملك قرار إيقاف الخدمة، وكيف تُدوّر المفاتيح، وكيف تُستعاد البيانات، ومن يجب إبلاغه. اختبر هذه الخطوات قبل وقوع حادث. بعد المشكلة، وثق السبب والإصلاح والإجراءات التي تمنع تكرارها.

راجع الصلاحيات والخدمات التي لم تعد مستخدمة كلما تغير الفريق أو المنتج. احتفظ بنسخة احتياطية مشفرة، واجعل استعادتها تجربة دورية موثقة. عند اكتشاف مشكلة، أوقف الوصول المتأثر أولًا، واحفظ الأدلة الضرورية، ثم غيّر المفاتيح من لوحة الخدمة لا من جهاز عام. اتفق مسبقًا على من يراجع الحادث ومن يقرر إعادة الخدمة، واكتب ما تعلمته لتقليل تكرار السبب.

## الخلاصة

- حافظ على التحديثات وقلل الخدمات والصلاحيات غير الضرورية.
- احم الأسرار والحسابات والملفات من جهة الخادم.
- اختبر الاستعادة وخطة الاستجابة، لا تكتفِ بوجودهما.

إذا كنت تخطط لبناء منتج، [ابدأ بموجز واضح](/start) وسنناقش متطلبات الحماية ضمن النطاق.`,
    content_en: `## Reduce the attack surface

Remove pages, accounts and extensions you do not need, and update frameworks, libraries and servers regularly. Updates address known weaknesses; postponing them leaves old components exposed. Keep an inventory of dependencies and versions so maintenance is deliberate.

Never put passwords or service keys in a repository or browser interface. Store secrets in server configuration and rotate them if they appear in logs, screenshots or public files.

## Protect accounts and data

Use unique, long passwords and enable multi-factor authentication for administrator accounts. Give each person only the access they need and review roles regularly. Protect sessions, limit login attempts and avoid revealing whether an email address is registered in authentication errors.

Validate input on the server, use parameterized queries, and set request and upload limits. For private storage, policies should associate each object with its user and project rather than relying on a hidden interface.

## Prepare backups and monitoring

Backups should be scheduled and protected, but recovery must be tested. Keep a copy separate from the operational account and define who can access it. An untested backup is not a recovery plan.

Monitor server errors, unusual sign-in patterns and permission changes. Collect only necessary logs and exclude secrets and personal data. Establish a clear process for reporting, containment and recovery.

## Plan for response

Know who can pause service, how credentials are rotated, how data is restored and who needs to be notified. Practice these steps before an incident. Afterwards, document the cause, fix and prevention work.

Review permissions and unused services whenever the product or team changes. Keep an encrypted backup and rehearse a documented restoration. When a problem is found, first revoke the affected access, preserve necessary evidence, and rotate credentials from the service's trusted console. Agree in advance who reviews the incident and approves restoring service, then record lessons that reduce the chance of recurrence.

## Key takeaways

- Keep software current and remove unnecessary services and privileges.
- Protect secrets, accounts and files on the server side.
- Test recovery and response plans instead of merely documenting them.

Planning a product? [Start a clear project brief](/start) and we will include security requirements in the scope.`,
    published_at: publishedAt,
    reading_time: 4,
    category: 'engineering',
    cover_seed: 'secure-orbit-04',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 4,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
  {
    id: 'fallback-mobile-app-timeline',
    slug: 'how-long-does-mobile-app-development-take',
    title_ar: 'كم يستغرق تطوير تطبيق جوال؟',
    title_en: 'How long does mobile app development take?',
    description_ar: 'تعرف على مراحل التنفيذ وما الذي يسرّع المشروع أو يؤخره.',
    description_en: 'Understand the delivery stages and the decisions that speed up or delay a project.',
    excerpt_ar: 'المدة تتأثر بالنطاق والقرارات والتكاملات، وليس بعدد الشاشات وحده.',
    excerpt_en: 'Timing depends on scope, decisions and integrations—not screen count alone.',
    content_ar: `## لا تقِس المشروع بعدد الشاشات فقط

شاشتان قد تخفيان أدوارًا وحالات كثيرة، بينما تدفق بسيط قد يغطي احتياجًا واضحًا. يتحدد الجدول بالنطاق المطلوب، والتصميم والمحتوى والتكاملات والاختبار والنشر. تحديد هذه العناصر قبل الالتزام بموعد يجعل التقدير أكثر واقعية.

اسأل عن النتيجة التي يجب أن تكون جاهزة، وما الذي يمكن أن يأتي في مرحلة لاحقة. إطلاق محدود يختبر المسار الأساسي أسرع من محاولة تنفيذ كل فكرة في أول إصدار.

## مراحل العمل

تبدأ المشاريع بفهم المستخدمين والهدف، ثم تحديد الأولويات والقيود. بعد ذلك تُبنى خريطة تجربة ونموذج تصميم، ويُراجع مبكرًا قبل توسيع التنفيذ. هذه المراجعات تقلل إعادة بناء واجهات لم تُفهم جيدًا.

يتضمن التطوير بناء الواجهات والخدمات والبيانات، ودمج الأنظمة، ثم اختبار حالات الاستخدام على أجهزة وأحجام مختلفة. يشمل التحضير للنشر إعداد الحسابات والتوقيعات والمواد المطلوبة ومراجعة سياسات المنصات.

## ما الذي يسبب التأخير؟

تأخر المحتوى أو القرارات أو الوصول إلى حسابات الخدمات يوقف أجزاء من العمل. تغييرات النطاق بعد بدء التطوير تعيد التصميم والاختبار. التكاملات غير الموثقة والبيانات القديمة قد تكشف حالات لم تكن ظاهرة في البداية.

يمكن تقليل ذلك بتعيين صاحب قرار، وجدولة مراجعات قصيرة، وتجهيز الأصول والحسابات مبكرًا، وتسجيل ما هو داخل النطاق. خصص وقتًا للاختبار والإصلاح بدل وضع كل الوقت في كتابة الشيفرة.

## كيف تتعامل مع موعد ثابت؟

ابدأ من التاريخ إلى الخلف وحدد ما لا بد أن يعمل في ذلك اليوم. إذا كان الوقت محدودًا، قلل نطاق الإصدار بدل إلغاء ضمانات الجودة. قسم المتطلبات إلى مراحل، وحدد مخاطر الموافقات أو النشر مبكرًا.

لا تقبل وعدًا بمدة من دون معرفة ما يشمله، وما يعتمد على أطراف أخرى، وكيف تُدار التغييرات. الخطة الجيدة تشرح المراحل ونقاط المراجعة والافتراضات.

## الخلاصة

- المدة تعتمد على التعقيد والقرارات والتكاملات والاختبار.
- جهوزية المحتوى وصاحب القرار تقلل التوقف وإعادة العمل.
- عند ضغط الموعد، قلص النطاق واحمِ وقت الاختبار.

شارك الموعد والقيود في [موجز مشروعك](/start) لتحديد خطة واقعية.`,
    content_en: `## Do not measure a project by screens alone

Two screens can hide many roles and states, while a simple flow can meet a clear need. Schedule depends on scope, design, content, integrations, testing and release preparation. Clarifying these before committing to a date makes an estimate more realistic.

Ask what must be ready and what can follow later. A focused release that tests the core journey is usually faster than trying to include every idea in the first version.

## The stages of delivery

Projects begin by understanding users and outcomes, then prioritizing requirements and constraints. A journey map and design prototype are reviewed early before implementation expands. Those reviews reduce the risk of rebuilding interfaces based on misunderstood needs.

Development includes interface, services and data work, integrations, then tests across use cases, devices and screen sizes. Release preparation may involve accounts, signing, required materials and platform policy reviews.

## What causes delays?

Late content, decisions or access to service accounts can block work. Scope changes after development starts repeat design and testing. Poorly documented integrations and old data can reveal cases that were not visible at the beginning.

Reduce delays by naming a decision-maker, scheduling short reviews, preparing assets and accounts early, and documenting scope. Reserve time for testing and fixes instead of assigning the entire schedule to implementation.

## Working with a fixed date

Plan backwards from the date and define what must work that day. If time is limited, reduce release scope rather than removing quality safeguards. Phase the requirements and identify approval or release risks early.

Do not accept a timeline without knowing what it includes, what depends on outside parties and how changes are handled. A useful plan explains phases, review points and assumptions.

## Key takeaways

- Timing depends on complexity, decisions, integrations and testing.
- Ready content and an available decision-maker reduce idle time and rework.
- Under a tight deadline, reduce scope and protect testing time.

Include your date and constraints in the [project brief](/start) to build a realistic plan.`,
    published_at: publishedAt,
    reading_time: 4,
    category: 'engineering',
    cover_seed: 'mobile-timeline-05',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 5,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
  {
    id: 'fallback-conversion-design',
    slug: 'design-mistakes-that-hurt-conversion',
    title_ar: 'أخطاء تصميم تقتل نسبة التحويل',
    title_en: 'Design mistakes that quietly hurt conversion',
    description_ar: 'إشارات عملية تكشف أين يتردد الزائر وكيف تجعل الخطوة التالية أوضح.',
    description_en: 'Practical signals that reveal hesitation and make the next step easier to understand.',
    excerpt_ar: 'التحويل يبدأ من وضوح القيمة والثقة وسهولة إكمال المهمة، لا من الزخرفة.',
    excerpt_en: 'Conversion begins with clear value, trust and an easy task—not decoration.',
    content_ar: `## قيمة غير واضحة

إذا لم يفهم الزائر بسرعة ما الذي تقدمه ولمن، فلن يساعده زر لامع. اكتب عنوانًا يصف النتيجة بلغة الجمهور، وأضف سطرًا يوضح لمن تناسب الخدمة وما الخطوة التالية. اختبر الرسالة مع شخص لم ير الموقع من قبل.

تجنب المصطلحات الداخلية والوعود العامة. استخدم دليلًا محددًا مثل طريقة العمل أو نطاق الخدمة أو مثالًا واقعيًا، مع إبقاء المعلومات المهمة قريبة من قرار المستخدم.

## دعوة إجراء كثيرة أو مبهمة

عندما تتنافس أزرار كثيرة على الانتباه، يتردد المستخدم. اختر إجراءً أساسيًا لكل جزء من الصفحة واجعل نصه يصف النتيجة: «ابدأ موجز المشروع» أوضح من «اضغط هنا». اشرح ما سيحدث بعد النقر، خصوصًا إذا كانت الخطوة طويلة.

لا تضع زرًا لا يعمل أو رابطًا يبدو تفاعليًا بلا وجهة. اختبر المسار من البداية إلى رسالة النجاح، بما فيها حالات الخطأ والعودة إلى الحقول.

## احتكاك في النموذج

كل حقل إضافي يحتاج سببًا. اطلب الحد الأدنى الذي يسمح بالمتابعة، واجمع التفاصيل على خطوات إذا كان النموذج طويلًا. وضح الحقول الاختيارية، وعرض الأخطاء بجوار الحقول مع تعليمات قابلة للتنفيذ.

لا تمسح بيانات المستخدم عند الخطأ. اجعل لوحة المفاتيح مناسبة لنوع الحقل، واختبر الملء التلقائي والجوال واتجاه النص. أظهر ما سيحدث للبيانات المرسلة بعبارة خصوصية مفهومة.

## ضعف الثقة أو صعوبة القراءة

صور كبيرة لا تشرح المنتج قد تؤخر تحميل الصفحة وتزاحم الرسالة. استخدم أمثلة حقيقية، واذكر الحدود والعملية، وأظهر طريقة تواصل واضحة. لا تخفِ السعر إذا كان محددًا، ولا تعرض رقمًا غير موثوق إذا كان يعتمد على النطاق.

تأكد من التباين وحجم الخط والمسافات، خصوصًا على الهاتف. لا تعتمد على اللون وحده للحالة، وحافظ على تركيز لوحة المفاتيح واضحًا.

## اختبر السلوك لا الذوق

راقب إكمال المهام والأسئلة التي يطرحها المستخدمون ومكان التوقف. غيّر عنصرًا واحدًا في كل اختبار، واجمع بيانات كافية قبل استخلاص نتيجة. لا تخلط بين زيادة النقرات وتحسن النتيجة إذا كان المستخدم يتراجع لاحقًا.

## الخلاصة

- اشرح القيمة والجمهور والخطوة التالية بوضوح.
- قلل الحقول والاختيارات غير الضرورية.
- اختبر قابلية القراءة وإكمال المهمة، لا المظهر وحده.

إذا أردت مراجعة تدفق منتجك، [صفه في موجز المشروع](/start).`,
    content_en: `## An unclear value proposition

If visitors cannot quickly understand what you offer and who it serves, a bright button will not help. Write a headline that describes an outcome in the audience’s language, then explain who the service fits and what happens next. Test the message with someone who has not seen the site.

Avoid internal terms and broad promises. Use specific evidence such as the working process, service scope or a real example, keeping decision-critical information close to the user’s choice.

## Too many or vague calls to action

When many buttons compete for attention, people hesitate. Choose one primary action for each section and describe its outcome: “Start a project brief” is clearer than “Click here.” Explain what happens after the click, especially if the next step takes time.

Do not show a button that does nothing or a link without a destination. Test the full journey through success, errors and returning to fields.

## Friction in forms

Every extra field needs a reason. Ask for the minimum needed to continue, and split a long brief into steps. Mark optional fields and show actionable errors next to the relevant inputs.

Do not clear information when validation fails. Use the right keyboard for each field and test autofill, mobile layouts and text direction. Explain how submitted details are used in plain language.

## Low trust or poor readability

Large images that do not explain the product can slow the page and compete with its message. Use relevant examples, explain the process and boundaries, and provide a clear contact route. Do not hide a fixed price or invent a misleading one when work depends on scope.

Check contrast, type size and spacing, especially on phones. Do not rely on color alone to communicate status, and keep keyboard focus visible.

## Test behavior, not taste

Observe task completion, user questions and where people stop. Change one element at a time and gather enough evidence before drawing conclusions. More clicks do not mean a better outcome if users abandon the process later.

## Key takeaways

- Make value, audience and the next step explicit.
- Remove unnecessary fields and choices.
- Test readability and task completion, not appearance alone.

Want to review a product journey? [Describe it in a project brief](/start).`,
    published_at: publishedAt,
    reading_time: 4,
    category: 'design',
    cover_seed: 'conversion-path-06',
    author: 'Arcorbit Studio',
    is_published: true,
    sort_order: 6,
    created_at: publishedAt,
    updated_at: publishedAt,
  },
]
