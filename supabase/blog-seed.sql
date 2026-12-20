-- Run after setup.sql. Re-running this seed updates the matching slugs.
alter table public.blog_posts add column if not exists reading_time integer not null default 5;
alter table public.blog_posts add column if not exists category text not null default 'guides';
alter table public.blog_posts add column if not exists cover_seed text not null default '';
alter table public.blog_posts add column if not exists author text not null default 'Arcorbit Studio';

insert into public.blog_posts (
  title_ar, title_en, description_ar, description_en, slug,
  is_published, sort_order, excerpt_ar, excerpt_en, content_ar, content_en,
  published_at, reading_time, category, cover_seed, author
) values
(
  'كم تكلفة بناء موقع أو تطبيق؟ وكيف نحدد السعر',
  'What does a website or app cost, and how is the price set?',
  'شرح عملي للعوامل التي تغيّر تكلفة المشروع وكيف تحصل على تقدير موثوق.',
  'A practical guide to the decisions that shape a project estimate and make it dependable.',
  'cost-of-building-a-website-or-app', true, 1,
  'لا يبدأ التقدير من قائمة أسعار؛ بل من النطاق والقرارات والمخاطر التي يتطلبها المنتج.',
  'A useful estimate starts with scope, decisions and delivery risks—not a generic price list.',
  $ar$## لماذا لا يوجد سعر واحد؟

يتغير السعر بحسب ما يجب أن يفعله المنتج، ومن سيستخدمه، وما يحتاجه الفريق بعد الإطلاق. صفحة تعريفية لا تشبه منصة فيها حسابات وصلاحيات ومدفوعات وتقارير. تقدير المشروع من كلمة «تطبيق» فقط يخفي الفروق التي تحدد الجهد الحقيقي.

التقدير المسؤول يبدأ بفهم النتيجة المطلوبة، لا برقم جذاب. عندما يكون النطاق مجهولًا، يكون السعر الثابت المبكر تخمينًا قد يتحول لاحقًا إلى تغييرات أو تنازلات عن الجودة.

## العوامل التي تحرّك التكلفة

أول عامل هو النطاق: عدد الصفحات والشاشات وحالات الاستخدام والأدوار والتدفقات البديلة. يضاف إليه المحتوى واللغات ولوحة الإدارة والبحث والتقارير والإشعارات. كل وظيفة تحتاج واجهات وحالات خطأ واختبارات، وليست زرًا منفصلًا فقط.

تؤثر التكاملات والبيانات أيضًا. بوابة دفع أو خدمة خارجية قد تتطلب حسابات واعتمادات واختبارات للحالات الفاشلة. نقل بيانات قديمة أو بناء صلاحيات دقيقة يضيف قرارات ومخاطر يجب اكتشافها مبكرًا. كما تؤثر متطلبات الأداء والأمان وإمكانية الوصول وحجم الاستخدام.

## كيف نصل إلى تقدير قابل للاعتماد؟

صف المشكلة والمستخدمين والنتيجة التي ستثبت النجاح. رتّب الميزات إلى ضرورية للإطلاق وما يمكن أن ينتظر، وحدد ما لن يدخل في النسخة الأولى. أضف أمثلة واشرح ما يعجبك فيها تحديدًا.

بعدها تُرسم الرحلات الأساسية وتُراجع المتطلبات والتكاملات. يوضح التقدير الجيد الافتراضات والمخرجات والمراحل والأسئلة المفتوحة، بدل رقم منفصل عن نطاقه. اطلب أن يبين العرض ما هو مشمول وما الذي يعد تغييرًا.

## تقليل التكلفة دون إضعاف المنتج

ابدأ بنسخة صغيرة تحل المسار الأهم كاملًا بدل نصف كل ميزة. استخدم أدوات مناسبة ومثبتة، وجهّز المحتوى وقرارات العمل مبكرًا، واطلب مراجعات قصيرة. تقسيم الإطلاق إلى مراحل يسمح بالتعلم قبل الاستثمار في وظائف قليلة الاستخدام.

لا تختزل الاختبار أو الأمان أو سهولة الاستخدام؛ إصلاح الأعطال بعد الإطلاق قد يكلف أكثر. السعر يُحدد بعد دراسة تفاصيل المشروع، مع نطاق واضح وافتراضات مكتوبة وخطة تحسين متفق عليها.

## الخلاصات

- السعر مرتبط بنطاق وافتراضات مكتوبة.
- التكاملات والبيانات والجودة مهمة مثل عدد الوظائف.
- الأولويات والمراحل تقلل الهدر دون التفريط بالأساسيات.$ar$,
  $en$## Why there is no single price

The cost depends on what the product must do, who will use it, and what your team needs after launch. A small informational site is different from a platform with accounts, permissions, payments and reporting. Estimating from the word “app” hides the differences that determine real effort.

A responsible estimate begins with the outcome, not an attractive number. When scope is unknown, an early fixed price is only a guess; later it can become change requests or quality compromises.

## What changes the cost

Scope is the first factor: pages, screens, user journeys, roles and alternate states. Content, languages, an admin workspace, search, reporting and notifications matter too. Each feature needs interface states, error handling and testing; it is rarely just one isolated button.

Integrations and data also shape the work. A payment provider may require accounts, approvals, test scenarios and failure handling. Migrating old data or defining detailed permissions adds decisions and risks. Performance, security, accessibility and expected usage all affect the plan.

## How to get a dependable estimate

Describe the problem, users and outcome that will demonstrate success. Sort features into “needed for launch” and “can wait,” and say what is out of scope for the first release. Share examples and explain what you value in them.

Next, map the main journeys and review technical requirements and integrations. A useful estimate documents assumptions, deliverables, phases and unanswered questions instead of presenting a number detached from scope. Ask what is included and what counts as a change.

## Reduce cost without weakening the product

Release a small version that completes the most important journey instead of half-building every feature. Choose proven tools that fit the product, prepare content and decisions early, and schedule short reviews. Phased delivery lets you learn before investing in rarely used features.

Do not cut testing, security or usability; fixing failures after launch can cost more. The price follows a clear scope, written assumptions and an agreed path for improvements.

## Key takeaways

- A price belongs to a defined scope and written assumptions.
- Integrations, data and quality matter as much as feature count.
- Priorities and phases reduce waste without sacrificing essentials.$en$,
  '2026-11-18T09:00:00Z', 5, 'planning', 'estimate-orbit-01', 'Arcorbit Studio'
),
(
  'موقع أم تطبيق؟ كيف تختار', 'Website or app? A practical way to choose',
  'اختيار القناة المناسبة يبدأ من سلوك المستخدم والمهمة، لا من الموضة.',
  'Choose a channel from user behavior and the job to be done, not from trends.',
  'website-or-mobile-app', true, 2,
  'قارن الوصول والتكرار والقدرات المطلوبة قبل أن تقرر بناء موقع أو تطبيق.',
  'Compare reach, frequency and required capabilities before choosing a website or app.',
  $ar$ابدأ بالمهمة التي يريد المستخدم إنجازها ومتى يحتاجها وكم مرة يعود إليها. الموقع مناسب للمعلومات والروابط والوصول السريع، بينما قد يضيف التطبيق قيمة عند الاستخدام المتكرر أو الحاجة إلى إشعارات وخصائص جهاز. لا يكفي تكرار الاستخدام وحده لتبرير التثبيت والصيانة.

اختبر تجربة الهاتف أولًا. قد يكون نموذج واضح وصفحة سريعة ومحتوى مفهوم أفضل من تطبيق مستقل. إذا ظهرت حاجة حقيقية، ابدأ بتطبيق يكمل الموقع بدل تكراره. خطط لمصدر البيانات وتسجيل الدخول والروابط المشتركة حتى لا تتحول القناتان إلى منتجين منفصلين.

قارن تكلفة التطوير على الأنظمة المختلفة ومراجعات المتاجر والتحديثات والدعم واكتساب المستخدمين. حدّد دور كل قناة ومؤشر نجاحها. ابدأ بأبسط حل ينجز المهمة، ووسع المنتج بناءً على سلوك المستخدم لا على الانطباع.

## الخلاصات

- الموقع يسهل الاكتشاف والوصول والمشاركة.
- التطبيق يناسب قيمة متكررة أو قدرة جهاز أساسية.
- ابدأ بالقناة الأبسط ثم وسعها بناءً على الاستخدام.$ar$,
  $en$Start with the task people need to complete, when they need it and how often they return. A website is a strong fit for information, shared links and quick access. An app may add value for repeated use, meaningful notifications or essential device capabilities. Frequency alone does not justify installation and maintenance.

Test the mobile website first. A clear form, fast page and useful content may outperform a separate app. If evidence shows a need, build an app that complements the website instead of copying it. Plan shared data, sign-in and links so the channels do not become disconnected products.

Compare development across platforms, store reviews, updates, support and user acquisition. Give each channel a purpose and a measurable outcome. Start with the simplest solution that completes the task, then expand from observed behavior rather than assumption.

## Key takeaways

- Websites improve discovery, access and sharing.
- Apps fit recurring value or essential device capabilities.
- Start with the simplest channel and expand from real usage.$en$,
  '2026-11-18T09:00:00Z', 4, 'planning', 'channel-gate-02', 'Arcorbit Studio'
),
(
  'ما الذي يجب أن يتضمنه طلب المشروع', 'What to include in a useful project brief',
  'موجز جيد يقلل الافتراضات ويجعل العرض والخطوات التالية أكثر دقة.',
  'A good brief reduces assumptions and makes the proposal and next steps clearer.',
  'what-a-project-brief-should-include', true, 3,
  'لا تحتاج إلى مواصفات تقنية كاملة؛ اشرح المشكلة والمستخدمين والقيود.',
  'You do not need a full technical specification; explain the problem, users and constraints.',
  $ar$الموجز نقطة بداية مشتركة وليس امتحانًا تقنيًا أو عقدًا نهائيًا. اشرح ما يحدث اليوم وما يصعب على المستخدم ولماذا تريد تغييره. حدد الفئات الأساسية وما يحاول كل منها إنجازه، ثم صف النتيجة التي ستثبت نجاح المشروع.

اكتب الوظائف والصفحات المتوقعة ورتبها إلى ضرورية وما يمكن تأجيله. اذكر الأدوار والصلاحيات وحالات الخطأ، وما لا تريد بناءه في الإصدار الأول. للمشروع القائم، وضح ما يعمل وما يسبب الاحتكاك وما يجب الحفاظ عليه. الروابط المرجعية مفيدة إذا شرحت الجزء الذي تريد الاستلهام منه.

أضف القيود المعروفة: موعد مرتبط بحدث، أنظمة للتكامل، لغات، متطلبات وصول أو بيانات، ومن يراجع المحتوى والقرارات. لا تخمن التقنية إن لم تكن متأكدًا؛ اشرح الأنظمة الحالية واترك التوصية للمراجعة.

دوّن المجهول كسؤال مفتوح. بعد الإرسال تُراجع الأولويات ويُعد عرض يوضح النطاق والمخرجات والتقنيات والمدة والسعر والافتراضات والاستثناءات.

## الخلاصات

- المشكلة والنتيجة أهم من قائمة أمنيات طويلة.
- الأولويات والقيود تقلل التخمين.
- اكتب المجهول كسؤال؛ لا تحتاج معرفة كل الإجابات.$ar$,
  $en$A brief is a shared starting point, not a technical exam or final contract. Explain what happens today, what is difficult for users and why it should change. Identify the main user groups, their tasks and the outcome that would demonstrate success.

List likely functions and pages, then sort them into essential and later. Include roles, permissions, error cases and what should stay out of the first release. For an existing product, say what works, where friction appears and what must remain. References help when you explain the specific quality you value.

Add known constraints: a date tied to an event, systems to integrate, language or accessibility needs, data requirements, and who reviews decisions and content. Do not guess a technology stack if you are unsure; describe current systems and let the review guide the recommendation.

Record unknowns as questions. After submission, priorities are reviewed and a proposal documents scope, deliverables, technology, timing, price, assumptions and exclusions.

## Key takeaways

- The problem and outcome matter more than a long wish list.
- Priorities and constraints reduce guesswork.
- Record unknowns as questions; you do not need every answer.$en$,
  '2026-11-18T09:00:00Z', 4, 'planning', 'brief-arc-03', 'Arcorbit Studio'
),
(
  'كيف تحمي موقعك من الاختراق', 'Practical ways to protect a website',
  'أساسيات عملية تقلل المخاطر وتحسن الاستجابة عند وقوع مشكلة.',
  'Practical fundamentals that reduce risk and improve incident response.',
  'protecting-a-website-from-attacks', true, 4,
  'الحماية عملية مستمرة تشمل التحديث والصلاحيات والنسخ الاحتياطي والمراقبة.',
  'Security is an ongoing practice of updates, access control, backups and monitoring.',
  $ar$أزل الحسابات والإضافات والخدمات التي لا تحتاجها، وحدّث المكتبات والخادم بانتظام. احتفظ بقائمة للمكونات والإصدارات لتعرف ما يحتاج إلى متابعة. لا تضع كلمات المرور أو مفاتيح الخدمات في المستودع أو واجهة المتصفح؛ خزّن الأسرار في إعدادات الخادم ودوّرها عند انكشافها.

استخدم كلمات مرور فريدة، وفعّل المصادقة متعددة العوامل للحسابات الإدارية، وامنح كل مستخدم أقل صلاحيات يحتاجها. راجع الأدوار دوريًا، وحدد محاولات الدخول، ولا تكشف في رسائل الخطأ ما إذا كان البريد مسجلًا.

تحقق من المدخلات على الخادم واستخدم استعلامات مهيأة وحدد أحجام الطلبات والملفات. في التخزين الخاص، اربط سياسات الوصول بالمستخدم والمشروع. اجعل النسخ الاحتياطية مجدولة ومحمية، واختبر الاستعادة منها بدل الاكتفاء بوجودها.

راقب أخطاء الخادم ومحاولات الدخول غير المعتادة وتغييرات الصلاحيات. اجمع الحد الأدنى من السجلات واحذف الأسرار والبيانات الشخصية منها. اعرف من يوقف الخدمة وكيف تدوّر المفاتيح وتستعيد البيانات، ثم اختبر الخطة قبل وقوع حادث.

## الخلاصات

- حافظ على التحديثات وقلل الخدمات والصلاحيات.
- احم الحسابات والأسرار والملفات من جهة الخادم.
- اختبر النسخ الاحتياطية وخطة الاستجابة.$ar$,
  $en$Remove accounts, extensions and services you do not need, and update libraries and servers regularly. Keep an inventory of components and versions. Never put passwords or service keys in a repository or browser code; store secrets in server configuration and rotate them if exposed.

Use unique passwords, enable multi-factor authentication for administrator accounts and grant each person only the access they need. Review roles regularly, limit login attempts and avoid disclosing whether an email address is registered in authentication errors.

Validate input on the server, use parameterized queries and set upload limits. For private storage, policies should associate each object with its user and project. Schedule protected backups and test recovery rather than assuming a backup will work.

Monitor server errors, unusual sign-ins and permission changes. Collect only necessary logs and exclude secrets and personal data. Know who can pause service, rotate credentials and restore data, then practice the plan before an incident.

## Key takeaways

- Keep software current and remove unnecessary services and privileges.
- Protect accounts, secrets and files on the server.
- Test backups and response plans.$en$,
  '2026-11-18T09:00:00Z', 4, 'engineering', 'secure-orbit-04', 'Arcorbit Studio'
),
(
  'كم يستغرق تطوير تطبيق جوال؟', 'How long does mobile app development take?',
  'تعرف على مراحل التنفيذ وما الذي يسرّع المشروع أو يؤخره.',
  'Understand the delivery stages and the decisions that speed up or delay a project.',
  'how-long-does-mobile-app-development-take', true, 5,
  'المدة تتأثر بالنطاق والقرارات والتكاملات، وليس بعدد الشاشات وحده.',
  'Timing depends on scope, decisions and integrations—not screen count alone.',
  $ar$لا يقاس المشروع بعدد الشاشات وحده؛ فشاشتان قد تخفيان أدوارًا وحالات كثيرة. تتحدد المدة بالنطاق والتصميم والمحتوى والتكاملات والاختبار والنشر. حدّد ما يجب أن يكون جاهزًا وما يمكن أن يأتي لاحقًا، فإطلاق مركز يختبر المسار الأساسي أسرع من محاولة تنفيذ كل فكرة.

تبدأ المراحل بفهم المستخدمين والهدف، ثم ترتيب الأولويات والقيود ورسم الرحلة ونموذج التصميم. مراجعة النموذج مبكرًا تقلل إعادة بناء واجهات لم تُفهم جيدًا. يلي ذلك بناء الواجهات والخدمات والبيانات ودمج الأنظمة، ثم اختبار الحالات على أجهزة وأحجام مختلفة.

يتأخر العمل عندما يتأخر المحتوى أو القرار أو الوصول إلى حساب خدمة. تغييرات النطاق تعيد التصميم والاختبار، والتكامل غير الموثق يكشف حالات متأخرة. عيّن صاحب قرار، وجدول مراجعات قصيرة، وجهز الأصول والحسابات، وخصص وقتًا للاختبار والإصلاح.

عند وجود موعد ثابت، خطط بالعكس وحدد ما لا بد أن يعمل. قلص نطاق الإصدار بدل حذف ضمانات الجودة، وسجل الاعتماديات ونقاط الموافقة.

## الخلاصات

- المدة تعتمد على التعقيد والقرارات والتكاملات والاختبار.
- جهوزية المحتوى وصاحب القرار تقلل إعادة العمل.
- عند ضغط الموعد، قلص النطاق واحمِ وقت الاختبار.$ar$,
  $en$Do not measure a project by screens alone: two screens can hide many roles and states. Timing depends on scope, design, content, integrations, testing and release preparation. Define what must be ready and what can follow; a focused release that tests the core journey is faster than including every idea.

Stages begin with users, outcomes, priorities and constraints, followed by a journey map and design prototype. Early review reduces rebuilding interfaces based on misunderstood needs. Development then covers interface, services, data and integrations, followed by testing across use cases, devices and screen sizes.

Late content, decisions or account access can block work. Scope changes repeat design and testing, and undocumented integrations reveal hidden cases. Name a decision-maker, schedule short reviews, prepare assets and accounts early, and reserve time for fixes.

For a fixed date, plan backwards and define what must work. Reduce release scope rather than removing quality safeguards, and document dependencies and approval points.

## Key takeaways

- Timing depends on complexity, decisions, integrations and testing.
- Ready content and an available decision-maker reduce rework.
- Under a tight deadline, reduce scope and protect testing time.$en$,
  '2026-11-18T09:00:00Z', 4, 'engineering', 'mobile-timeline-05', 'Arcorbit Studio'
),
(
  'أخطاء تصميم تقتل نسبة التحويل', 'Design mistakes that quietly hurt conversion',
  'إشارات عملية تكشف أين يتردد الزائر وكيف تجعل الخطوة التالية أوضح.',
  'Practical signals that reveal hesitation and make the next step easier to understand.',
  'design-mistakes-that-hurt-conversion', true, 6,
  'التحويل يبدأ من وضوح القيمة والثقة وسهولة إكمال المهمة، لا من الزخرفة.',
  'Conversion begins with clear value, trust and an easy task—not decoration.',
  $ar$إذا لم يفهم الزائر ما الذي تقدمه ولمن، فلن يساعده زر لامع. اكتب عنوانًا يصف النتيجة بلغة الجمهور، وأضف سطرًا يوضح لمن تناسب الخدمة وما الخطوة التالية. تجنب المصطلحات الداخلية والوعود العامة، واستخدم مثالًا أو دليلًا محددًا.

عندما تتنافس أزرار كثيرة على الانتباه، يتردد المستخدم. اختر إجراءً أساسيًا لكل جزء واجعل نصه يصف النتيجة. اشرح ما سيحدث بعد النقر، واختبر المسار حتى رسالة النجاح وحالات الخطأ والعودة إلى الحقول.

كل حقل إضافي يحتاج سببًا. اطلب الحد الأدنى، وقسم النموذج الطويل إلى خطوات، ووضح الاختياري. اعرض أخطاء قابلة للتنفيذ بجوار الحقول ولا تمسح بيانات المستخدم عند الخطأ. اختبر الملء التلقائي والجوال واتجاه النص.

الصور الكبيرة غير المرتبطة قد تبطئ الصفحة وتزاحم الرسالة. استخدم أمثلة مناسبة، ووضح العملية والحدود، واجعل التواصل ظاهرًا. تحقق من التباين وحجم الخط والتركيز المرئي، ولا تعتمد على اللون وحده.

راقب إكمال المهام والأسئلة ومكان التوقف. غيّر عنصرًا واحدًا في كل مرة، ولا تعتبر زيادة النقرات نجاحًا إذا تراجع المستخدم لاحقًا.

## الخلاصات

- اشرح القيمة والجمهور والخطوة التالية.
- قلل الحقول والاختيارات غير الضرورية.
- اختبر إكمال المهمة وقابلية القراءة.$ar$,
  $en$If visitors cannot quickly understand what you offer and who it serves, a bright button will not help. Write a headline that describes an outcome in the audience’s language. Explain who the service fits and what happens next. Avoid internal terms and broad promises; use specific evidence.

When many buttons compete for attention, people hesitate. Choose one primary action for each section and describe its outcome. Explain what happens after the click, and test the full journey through success, errors and returning to fields.

Every extra form field needs a reason. Ask for the minimum needed, split long briefs into steps, and mark optional fields. Show actionable errors next to inputs and preserve information when validation fails. Test autofill, mobile layouts and text direction.

Unrelated large images can slow pages and compete with the message. Use relevant examples, explain process and boundaries, and provide a clear contact route. Check contrast, type size and visible keyboard focus; do not rely on color alone.

Observe task completion, user questions and where people stop. Change one element at a time, and do not call more clicks a success if users abandon the process later.

## Key takeaways

- Make value, audience and the next step explicit.
- Remove unnecessary fields and choices.
- Test readability and task completion.$en$,
  '2026-11-18T09:00:00Z', 4, 'design', 'conversion-path-06', 'Arcorbit Studio'
)
on conflict (slug) do update set
  title_ar = excluded.title_ar,
  title_en = excluded.title_en,
  description_ar = excluded.description_ar,
  description_en = excluded.description_en,
  is_published = excluded.is_published,
  sort_order = excluded.sort_order,
  excerpt_ar = excluded.excerpt_ar,
  excerpt_en = excluded.excerpt_en,
  content_ar = excluded.content_ar,
  content_en = excluded.content_en,
  published_at = excluded.published_at,
  reading_time = excluded.reading_time,
  category = excluded.category,
  cover_seed = excluded.cover_seed,
  author = excluded.author,
  updated_at = now();

update public.blog_posts
set content_ar = content_ar || E'\n\n' || case slug
    when 'website-or-mobile-app' then $ar$## قارن الخيارات على أساس الاستخدام

قبل الالتزام، ارسم مسار المستخدم من أول اكتشاف الخدمة حتى إتمام المهمة. اسأل أين يبدأ هذا المسار: هل يفتح رابطًا من رسالة، أم يعود إلى حسابه عدة مرات في الأسبوع؟ هل يحتاج إلى إشعار فوري، أو حفظ بيانات محلية، أو استخدام الكاميرا؟ الإجابة تساعد على اختيار القناة بدل اتخاذ القرار بناءً على تفضيل شخصي.

اكتب جدولًا بسيطًا يقارن الوصول والتكرار والقدرات والتكلفة التشغيلية. ضع في جانب الموقع سهولة المشاركة والتحديث والعمل على أجهزة متنوعة، وفي جانب التطبيق التفاعل المتكرر والإشعارات وبعض خصائص الجهاز. ثم تحقق من أن الفائدة لا يمكن تحقيقها بتجربة ويب جيدة. لا تجعل وجود التطبيق مؤشر النجاح؛ قس إكمال المهمة والعودة والرضا.

يمكن إطلاق نسخة ويب متجاوبة أولًا، ومراقبة الأسئلة والتخلي عن الخطوات ومعدل العودة. إذا ظهرت حاجة محددة، اختر تطبيقًا يضيف تلك القيمة فقط. خطط لمصدر بيانات واحد وروابط تفتح المحتوى الصحيح وتسجيل دخول متسق، حتى لا يضطر المستخدم إلى إعادة العمل عند الانتقال بين القنوات.

راجع كذلك من سيدير كل نسخة، وكيف ستصل التحديثات إلى المستخدمين، وما تكلفة الدعم والاختبار على الأجهزة. القرار الجيد يوازن سهولة الوصول مع القيمة المتكررة ويترك مجالًا للتوسع عندما تدعمه ملاحظات الاستخدام.$ar$
    when 'what-a-project-brief-should-include' then $ar$## حوّل الفكرة إلى معلومات قابلة للمراجعة

ابدأ بمثال واقعي لا بوصف عام. اشرح ما يفعله شخص اليوم خطوة بخطوة، وأين يضيع الوقت أو تظهر الأخطاء، وما النتيجة الأفضل التي تريدها. إذا كان هناك أكثر من نوع مستخدم، اذكر ما يحتاجه كل نوع وما الذي يجب ألا يستطيع الوصول إليه. هذا يوضح تدفقات العمل والصلاحيات قبل أن تصبح مفاجآت أثناء التنفيذ.

أرفق أي مادة تساعد على فهم الوضع: صور للشاشات الحالية، نموذج محتوى، ملف بيانات تجريبي بعد إزالة معلوماته الخاصة، أو رابط لمرجع. لا ترسل أسرارًا أو بيانات عملاء حقيقية. اكتب بجوار كل مرجع ما الذي تريد الاستفادة منه، مثل ترتيب المعلومات أو طريقة البحث، وما الذي لا يناسب مشروعك. بهذه الطريقة يصبح المرجع نقطة نقاش لا تعليمات مبهمة.

أضف ما تعرفه عن الأنظمة الموجودة، ومَن يملك الحسابات، ومتطلبات اللغات وإمكانية الوصول، وموعد القرار. إذا لم تعرف اختيار التقنية، صرّح بذلك بدل اختيار أدوات عشوائية. وضح من يراجع التصميم والمحتوى ويعتمد التسليم، لأن سرعة الرد جزء من الخطة.

قبل الإرسال، اقرأ الموجز كما لو كنت شخصًا جديدًا على الفكرة. هل تظهر المشكلة والمستخدمون والأولوية والقيود؟ إذا بقيت إجابة مجهولة، سجلها كسؤال. الموجز النافع لا يزيل كل الغموض، لكنه يميز الحقائق عن الافتراضات ويجعل الخطوة التالية محددة.$ar$
    when 'protecting-a-website-from-attacks' then $ar$## اجعل الحماية جزءًا من دورة العمل

ابدأ بجرد ما يعمل فعلًا: أسماء النطاقات، الخدمات الخارجية، الحسابات الإدارية، المكتبات، قواعد البيانات ومواقع النسخ الاحتياطية. احذف الحسابات غير المستخدمة، وعيّن مسؤولًا لكل خدمة، وجدول مراجعة دورية للتحديثات. لا تمنح صلاحيات الإدارة لمجرد أن إعدادها أسهل؛ الحسابات ذات الامتياز العالي يجب أن تكون قليلة ومحمية بمصادقة متعددة العوامل.

ضع حدودًا واضحة للمدخلات والملفات. تحقق من الصيغة والطول والنوع على الخادم، وقيّد حجم الطلبات، واحفظ الملفات الخاصة في تخزين خاص بسياسات تربطها بصاحبها. لا تعتمد على إخفاء زر في الواجهة كوسيلة حماية. يجب أن يرفض الخادم الوصول غير المصرح به حتى عند استدعاء الواجهة البرمجية مباشرة.

احتفظ بسجل للتغييرات المهمة مثل تعديل الصلاحيات ونشر المحتوى، لكن لا تسجل كلمات المرور أو رموز الجلسات أو البيانات الشخصية التي لا تحتاجها. راقب محاولات الدخول المتكررة، وتأكد أن رسائل الخطأ لا تكشف وجود حساب. اختبر استعادة نسخة احتياطية في بيئة منفصلة وسجل المدة والخطوات التي احتجتها.

ضع خطة حادث قصيرة تتضمن شخص التواصل، وطريقة إيقاف مفتاح أو حساب، ومكان النسخ، وخطوات استعادة الخدمة. بعد أي مشكلة، أصلح السبب الجذري وراجع الضوابط التي سمحت بها. الحماية ليست إعدادًا ينتهي؛ إنها مراجعة مستمرة تتغير مع المنتج ومستخدميه.$ar$
    when 'how-long-does-mobile-app-development-take' then $ar$## ابنِ جدولًا واقعيًا لا وعدًا سريعًا

التقدير يبدأ بتقسيم العمل إلى مخرجات يمكن مراجعتها: موجز ومتطلبات، خريطة تجربة، تصميم قابل للاختبار، تنفيذ المسارات الأساسية، تكاملات، اختبار وإعداد الإصدار. لكل مخرج اعرف ما الذي يجب أن يكتمل قبله، ومن يراجعه، وما المدة المتوقعة لرد الملاحظات. هذا يكشف الاعتماديات التي تختفي عند الحديث عن عدد الشاشات فقط.

ضع وقتًا للاكتشاف الفني مبكرًا عندما توجد بيانات قديمة أو خدمة دفع أو تكامل غير موثق. نفذ تجربة صغيرة للتحقق من المخاطر قبل بناء بقية المنتج. وإذا كانت المنصات المستهدفة متعددة، حدد ما يمكن مشاركته وما يحتاج اختبارًا مستقلًا. الاختبار يشمل حالات الشبكة والأجهزة والحسابات، لا المسار المثالي فقط.

استخدم مراحل قصيرة لها نتيجة واضحة، مثل تجربة أولية ثم نسخة أساسية ثم تحسينات. في نهاية كل مرحلة راجع ما تغير وما بقي وما الذي يؤثر على الموعد. عندما تتأخر موافقة أو مادة، أعد ترتيب المهام بدل ترك الفريق ينتظر دون خطة. احتفظ باحتياطي للأخطاء والمراجعات ومتطلبات النشر، ولا تملأ كل يوم بمهام تنفيذية.

في العرض، اطلب رؤية الافتراضات ونقاط القرار وما يعتمد على العميل أو مزود خارجي. بعد الإطلاق استمر في متابعة الأعطال والتحديثات؛ فهي جزء من دورة المنتج وليست مفاجأة خارج الخطة. الجدول الموثوق يشرح كيف وصل إلى مدته وما الذي قد يغيرها.$ar$
    when 'design-mistakes-that-hurt-conversion' then $ar$## راقب لحظات التردد

ابدأ بملاحظة ما يراه المستخدم قبل الإجراء: هل يفهم لمن صُممت الخدمة؟ هل يعرف ما الذي سيحصل عليه وما الذي سيحدث بعد الضغط؟ ضع الدليل بجوار الادعاء، مثل خطوات العمل أو مثال واضح أو إجابة عن سؤال متكرر. لا تطلب من الزائر التنقل بين صفحات كثيرة للعثور على معلومة تؤثر في قراره.

راجع التسلسل البصري على الهاتف قبل سطح المكتب. اجعل العنوان والفائدة والإجراء الأساسي واضحين، ثم نظم التفاصيل حسب حاجة القارئ. استخدم أكثر من إشارة للحالات المهمة؛ لا تجعل اللون وحده يوضح الخطأ أو النجاح. الحقول يجب أن تشرح المطلوب وتعرض مثالًا مناسبًا، ورسالة الخطأ يجب أن تحدد كيفية الإصلاح.

اختبر النموذج كاملًا بلوحة المفاتيح والملء التلقائي وشاشات صغيرة. تأكد أن التركيز مرئي، وأن زر الإرسال لا يختفي خلف لوحة المفاتيح، وأن بيانات المستخدم تبقى عند وجود خطأ. راقب أين يتوقف الأشخاص والأسئلة التي يرسلونها، ثم اختر تعديلًا واحدًا قابلًا للقياس. لا تعتبر النقرات نجاحًا إذا لم تكتمل المهمة أو لم تكن النتيجة مفيدة.

تحقق من سرعة الصفحة أيضًا؛ الصور غير الضرورية والطلبات المتكررة تؤخر الوصول إلى المحتوى. استخدم صورًا توضح الخدمة، ونصًا مباشرًا، ومسارًا قصيرًا للمتابعة. التحسين المستمر يعتمد على أدلة الاستخدام واحترام وقت المستخدم، لا على إضافة مؤثرات أو أزرار جديدة.$ar$
    else ''
  end,
  content_en = content_en || E'\n\n' || case slug
    when 'website-or-mobile-app' then $en$## Compare channels against real usage

Before committing, map the user journey from discovering the service to completing a task. Ask where that journey begins: does someone open a shared link, or return to an account several times each week? Do they need timely notifications, offline data or a device capability such as a camera? The answer should guide the channel instead of a personal preference.

Make a simple comparison across access, frequency, capabilities and operating cost. A website is easy to share and update and works across devices; an app can support repeated interactions, notifications and some device features. Then check whether a strong web experience can provide the same benefit. Do not treat “having an app” as success; measure task completion, return use and satisfaction.

You can release a responsive website first, then observe questions, abandoned steps and repeat visits. If a specific need emerges, choose an app that adds that value. Plan one source of data, links that open the right content and consistent sign-in so users do not have to repeat work when moving between channels.

Also decide who will maintain each version, how updates reach users and what device testing and support will cost. A sound decision balances access with recurring value and leaves room to expand when usage evidence supports it.$en$
    when 'what-a-project-brief-should-include' then $en$## Turn an idea into reviewable information

Start with a real example rather than a broad description. Explain what someone does today, step by step, where time is lost or errors occur, and what a better outcome would look like. If there are multiple user types, say what each needs and what they must not be able to access. This brings workflows and permissions into view before they become delivery surprises.

Share material that helps explain the current situation: screenshots of existing screens, a sample content item, a sanitized data example or a reference link. Do not send secrets or real customer records. Beside each reference, note the quality you want to discuss—such as information hierarchy or search—and what does not fit your product. A reference then becomes a useful conversation rather than a vague instruction.

Include known systems, account ownership, language and accessibility requirements, and decision dates. If you do not know which technology to use, say so instead of choosing tools at random. Name the people who will review design and content and approve delivery; response time is part of the schedule.

Before sending, read the brief as someone new to the idea. Are the problem, users, priority and constraints clear? If an answer is unknown, record it as a question. A useful brief does not remove every uncertainty, but it separates facts from assumptions and makes the next step specific.$en$
    when 'protecting-a-website-from-attacks' then $en$## Make security part of the working cycle

Begin with an inventory of what is actually in use: domains, external services, administrator accounts, libraries, databases and backup locations. Remove unused accounts, assign an owner to each service and schedule dependency reviews. Do not grant administrator access because it is convenient; privileged accounts should be few and protected with multi-factor authentication.

Set clear limits for inputs and files. Validate format, length and type on the server, cap request sizes and keep private files in storage policies tied to their owner. Hiding a button is not a security control. The server must reject unauthorized access even when someone calls the API directly.

Keep an audit trail for important changes such as role updates and content publishing, but do not record passwords, session tokens or unnecessary personal data. Watch for repeated sign-in failures and ensure error messages do not reveal whether an account exists. Test restoring a backup in a separate environment and record the time and steps required.

Write a short incident plan with a contact person, steps for disabling a key or account, backup locations and recovery instructions. After an incident, fix the root cause and review the controls that allowed it. Security is not a one-time setting; it is a continuing review that changes with the product and its users.$en$
    when 'how-long-does-mobile-app-development-take' then $en$## Build a schedule, not a quick promise

Estimate work as reviewable outcomes: requirements, a journey map, a testable design, core implementation, integrations, quality checks and release preparation. For each outcome, identify its prerequisites, reviewer and expected feedback time. That exposes dependencies that disappear when a plan is described only by screen count.

Schedule early technical discovery when the project includes legacy data, payments or an undocumented integration. Run a small experiment to check risk before building the rest. If several platforms are involved, decide what can be shared and what needs independent testing. Quality checks should cover devices, account states and network failures, not only the ideal path.

Use short phases with visible results, such as a prototype, a focused first release and later improvements. At each review, record what changed, what remains and which decisions affect timing. If an approval or asset is late, reorder tasks rather than leaving the team idle. Reserve time for defects, review and release requirements instead of filling every day with implementation.

Ask proposals to show assumptions, decision points and dependencies on the client or an outside provider. After release, continue monitoring faults and updates; they are part of a product lifecycle, not an unexpected extra. A dependable schedule explains how its duration was estimated and what could change it.$en$
    when 'design-mistakes-that-hurt-conversion' then $en$## Look for moments of hesitation

Start with what a visitor sees before taking action. Do they understand who the service is for, what they will receive and what happens after they continue? Place evidence beside the claim, such as the working process, a relevant example or an answer to a frequent question. Do not make people search several pages for information that affects their decision.

Review the visual hierarchy on a phone first. Make the headline, benefit and primary action easy to find, then organize detail around the reader's needs. Use more than color to communicate important states. Fields should explain what is expected and offer a useful example; an error should tell the person how to fix it.

Test the full form with a keyboard, autofill and narrow screens. Confirm focus stays visible, the submit button is not hidden by the mobile keyboard, and entered information remains after an error. Observe where people stop and what questions they ask, then choose one measurable change. More clicks are not a success if the task is never completed or the result is not useful.

Check page speed too: unnecessary images and repeated requests delay access to the message. Use visuals that explain the service, direct wording and a short route to follow-up. Ongoing improvement depends on evidence and respect for the user's time, not on adding effects or more buttons.$en$
    else ''
  end,
  reading_time = case
    when slug in ('cost-of-building-a-website-or-app', 'website-or-mobile-app',
      'what-a-project-brief-should-include', 'protecting-a-website-from-attacks',
      'how-long-does-mobile-app-development-take', 'design-mistakes-that-hurt-conversion')
      then 5
    else reading_time
  end,
  updated_at = now()
where slug in (
  'website-or-mobile-app',
  'what-a-project-brief-should-include',
  'protecting-a-website-from-attacks',
  'how-long-does-mobile-app-development-take',
  'design-mistakes-that-hurt-conversion'
);
