import { expect, test, type Page, type Route } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function readEnvValue(name: string): string {
  const fromProcess = process.env[name]
  if (fromProcess) return fromProcess
  const envPath = resolve(process.cwd(), '.env')
  if (!existsSync(envPath)) {
    throw new Error(`Missing ${name}; cannot derive the Supabase mock origin.`)
  }
  const line = readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((entry) => entry.trim().startsWith(`${name}=`))
  if (!line) {
    throw new Error(`Missing ${name} in .env; cannot derive the Supabase mock origin.`)
  }
  return line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '')
}

const SUPABASE_URL = readEnvValue('VITE_SUPABASE_URL')
const SUPABASE_ORIGIN = new URL(SUPABASE_URL).origin
const AUTH_STORAGE_KEY = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`
const USER_ID = '11111111-1111-4111-8111-111111111111'
const PROJECT_ID = '22222222-2222-4222-8222-222222222222'
const NOW = '2026-12-23T10:00:00.000Z'

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers':
    'authorization, x-client-info, apikey, content-type, prefer, accept, accept-profile, content-profile, x-supabase-api-version',
  'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
  'access-control-expose-headers': 'content-range, x-supabase-api-version',
  'content-type': 'application/json',
}

interface Features {
  dashboard: boolean
  tracking: boolean
  emerald: boolean
  minimal: boolean
}

interface MockProject {
  id: string
  client_id: string
  title: string
  description: string
  status: string
  approved_at: string | null
  approved_version_id: string | null
  created_at: string
  updated_at: string
}

interface MockVersion {
  id: string
  project_id: string
  user_id: string
  version_number: number
  title: string
  summary: string
  analysis: {
    language: 'en' | 'ar'
    title: string
    tagline: string
    summary: string
    pages: string[]
    changeSummary: string
    design: { primary: string; secondary: string; accent: string; mood: string }
  }
  files: Array<{ path: string; content: string }>
  change_summary: string
  instruction: string | null
  rejection_feedback: string | null
  source_version_id: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  updated_at: string
}

interface MockFileRow {
  id: string
  project_id: string
  user_id: string
  storage_path: string
  file_name: string
  created_at: string
}

interface FailurePlan {
  status: number
  code: string
  error: string
}

interface MockBackend {
  user: { id: string; email: string; full_name: string }
  projects: Map<string, MockProject>
  versions: MockVersion[]
  files: MockFileRow[]
  versionFeatures: Map<string, Features>
  uploads: Array<{ path: string; bytes: number; contentType: string }>
  builderRequests: Array<{ body: Record<string, unknown>; authorization: string }>
  failNextGenerate: FailurePlan | null
  failNextApprove: FailurePlan | null
}

interface Copy {
  brand: string
  brandMark: string
  navHome: string
  navShop: string
  navAccount: string
  navAccountSigned: string
  navCart: string
  navDashboard: string
  navTracking: string
  eyebrow: string
  heroTitle: string
  heroBody: string
  shopCta: string
  featuredTitle: string
  details: string
  add: string
  back: string
  productBody: string
  cartTitle: string
  cartEmpty: string
  total: string
  checkout: string
  checkoutNote: string
  accountTitle: string
  signedWelcome: string
  accountBody: string
  logout: string
  email: string
  password: string
  loginBtn: string
  loginHint: string
  dashboardTitle: string
  dashboardIntro: string
  recentOrders: string
  orderOne: string
  orderOneMeta: string
  orderOneStatus: string
  orderTwo: string
  orderTwoMeta: string
  orderTwoStatus: string
  trackingTitle: string
  trackingIntro: string
  trackingStage: string
  trackingBody: string
  footer: string
  currency: string
  remove: string
  productNames: [string, string, string]
  prices: [number, number, number]
  badges: [string, string, string]
}

const COPY: Record<'en' | 'ar', Copy> = {
  en: {
    brand: 'Aurora Threads',
    brandMark: 'A',
    navHome: 'Home',
    navShop: 'Shop',
    navAccount: 'Sign in',
    navAccountSigned: 'Account',
    navCart: 'Cart',
    navDashboard: 'Dashboard',
    navTracking: 'Track order',
    eyebrow: 'New season · 2026',
    heroTitle: 'Wear the light.',
    heroBody: 'Thoughtfully cut essentials in natural fabrics, made for everyday movement.',
    shopCta: 'Shop the collection',
    featuredTitle: 'Featured pieces',
    details: 'View details',
    add: 'Add to cart',
    back: 'Back to shop',
    productBody: 'Relaxed fit, breathable weave, and a finish that gets softer with every wear.',
    cartTitle: 'Your bag',
    cartEmpty: 'Your bag is empty. Add something you love.',
    total: 'Total',
    checkout: 'Checkout',
    checkoutNote: 'Demo checkout complete — no payment was taken.',
    accountTitle: 'Demo account',
    signedWelcome: 'Welcome back, Alex',
    accountBody: 'You are signed in to the demo account. Your bag and orders stay in this preview.',
    logout: 'Sign out',
    email: 'Email',
    password: 'Password',
    loginBtn: 'Demo sign in',
    loginHint: 'Use any email and password to try the demo login.',
    dashboardTitle: 'Your dashboard',
    dashboardIntro: 'Recent orders and saved pieces from your account.',
    recentOrders: 'Recent orders',
    orderOne: 'Linen wrap dress · #A-1042',
    orderOneMeta: 'Placed 3 days ago',
    orderOneStatus: 'Delivered',
    orderTwo: 'Wool blend coat · #A-1098',
    orderTwoMeta: 'Placed yesterday',
    orderTwoStatus: 'On the way',
    trackingTitle: 'Track your order',
    trackingIntro: 'Order #A-1098 · Wool blend coat',
    trackingStage: 'In transit — arriving Thursday',
    trackingBody: 'Packed in our studio and handed to the courier.',
    footer: 'Aurora Threads · Demo storefront generated for preview.',
    currency: '$',
    remove: 'Remove',
    productNames: ['Aurelia Linen Dress', 'Nocturne Wool Coat', 'Solis Silk Scarf'],
    prices: [89, 149, 42],
    badges: ['New', 'Bestseller', 'Limited'],
  },
  ar: {
    brand: 'أورورا',
    brandMark: 'أ',
    navHome: 'الرئيسية',
    navShop: 'المتجر',
    navAccount: 'تسجيل الدخول',
    navAccountSigned: 'الحساب',
    navCart: 'السلة',
    navDashboard: 'لوحة الحساب',
    navTracking: 'تتبع الطلب',
    eyebrow: 'موسم جديد · 2026',
    heroTitle: 'أناقة تُشبهك.',
    heroBody: 'قطع أساسية بقصّات مدروسة وأقمشة طبيعية مريحة لكل يوم.',
    shopCta: 'تسوّق المجموعة',
    featuredTitle: 'قطع مختارة',
    details: 'عرض التفاصيل',
    add: 'أضف إلى السلة',
    back: 'العودة للمتجر',
    productBody: 'قصة مريحة وخامة تتنفس وتزداد نعومة مع كل استخدام.',
    cartTitle: 'سلة التسوق',
    cartEmpty: 'سلتك فارغة. أضف قطعة تحبها.',
    total: 'الإجمالي',
    checkout: 'إتمام الطلب',
    checkoutNote: 'تم إتمام الطلب التجريبي — لم يُخصم أي مبلغ.',
    accountTitle: 'الحساب التجريبي',
    signedWelcome: 'مرحبًا بعودتك، أليكس',
    accountBody: 'تم تسجيل الدخول إلى الحساب التجريبي. تبقى سلتك وطلباتك داخل المعاينة.',
    logout: 'تسجيل الخروج',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    loginBtn: 'تسجيل دخول تجريبي',
    loginHint: 'استخدم أي بريد وكلمة مرور لتجربة تسجيل الدخول.',
    dashboardTitle: 'لوحة الحساب',
    dashboardIntro: 'أحدث الطلبات والقطع المحفوظة في حسابك.',
    recentOrders: 'أحدث الطلبات',
    orderOne: 'فستان كتان · A-1042',
    orderOneMeta: 'قبل 3 أيام',
    orderOneStatus: 'تم التوصيل',
    orderTwo: 'معطف صوف · A-1098',
    orderTwoMeta: 'أمس',
    orderTwoStatus: 'قيد التوصيل',
    trackingTitle: 'تتبع الطلب',
    trackingIntro: 'الطلب A-1098 · معطف صوف',
    trackingStage: 'قيد الشحن — يصل الخميس',
    trackingBody: 'تم تغليفه في الاستوديو وتسليمه لشركة الشحن.',
    footer: 'أورورا · واجهة متجر تجريبية أُنشئت للمعاينة.',
    currency: 'ر.س ',
    remove: 'إزالة',
    productNames: ['فستان أوريليا الكتاني', 'معطف نوكتورن الصوفي', 'وشاح سوليس الحريري'],
    prices: [89, 149, 42],
    badges: ['جديد', 'الأكثر مبيعًا', 'إصدار محدود'],
  },
}

const PREVIEW_CSS = `
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; }
.app {
  --bg: #fbf8f3;
  --surface: #ffffff;
  --ink: #1e1a17;
  --muted: #6f645b;
  --line: #e8ded2;
  --primary: #6d28d9;
  --primary-strong: #4c1d95;
  --accent: #f59e0b;
  --soft: #f1e8fb;
  min-height: 100vh;
  background: var(--bg);
  color: var(--ink);
  font-family: "Segoe UI", Tahoma, system-ui, -apple-system, sans-serif;
  line-height: 1.5;
}
.app[data-palette="emerald"] {
  --bg: #f2faf6;
  --surface: #ffffff;
  --ink: #10231c;
  --muted: #4f6b60;
  --line: #d7ebe1;
  --primary: #065f46;
  --primary-strong: #064e3b;
  --accent: #10b981;
  --soft: #dff3e9;
}
.site-header {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 20px;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}
.app[data-palette="emerald"] .site-header {
  background: var(--primary-strong);
  color: #ffffff;
  border-bottom-color: transparent;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 700;
  font-size: 1.05rem;
  letter-spacing: -0.01em;
  cursor: pointer;
}
.brand-mark {
  display: inline-grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: var(--primary);
  color: #ffffff;
  font-size: 0.85rem;
}
.app[data-palette="emerald"] .site-header .brand-mark { background: var(--accent); color: #04231a; }
.site-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.nav-link {
  border: 1px solid transparent;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  padding: 7px 11px;
  border-radius: 999px;
  cursor: pointer;
}
.nav-link:hover { color: var(--primary); background: var(--soft); }
.nav-link.is-active { color: var(--primary); background: var(--soft); }
.app[data-palette="emerald"] .site-header .nav-link { color: #d1fae5; }
.app[data-palette="emerald"] .site-header .nav-link:hover,
.app[data-palette="emerald"] .site-header .nav-link.is-active {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.16);
}
.cart-count {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  margin-inline-start: 4px;
  border-radius: 999px;
  background: var(--accent);
  color: #1e1a17;
  font-size: 0.72rem;
  font-weight: 700;
}
.site-main { width: 100%; max-width: 1080px; margin: 0 auto; padding: 20px 20px 48px; }
.view { animation: view-in 220ms ease-out; }
@keyframes view-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
.hero { max-width: 660px; padding: 36px 0 28px; }
.eyebrow {
  margin: 0;
  color: var(--primary);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.hero h1 { margin: 10px 0 12px; font-size: clamp(2.1rem, 7vw, 3.5rem); line-height: 1.04; letter-spacing: -0.035em; }
.lede { margin: 0 0 20px; color: var(--muted); font-size: 0.96rem; max-width: 520px; }
.section-head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 10px; margin: 8px 0 16px; }
.section-head h2 { margin: 0; font-size: 1.35rem; letter-spacing: -0.02em; }
.primary-btn, .secondary-btn, .text-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 999px;
  font: inherit;
  font-size: 0.84rem;
  font-weight: 650;
  padding: 10px 18px;
  cursor: pointer;
}
.primary-btn { border: 1px solid var(--primary); background: var(--primary); color: #ffffff; }
.primary-btn:hover { background: var(--primary-strong); border-color: var(--primary-strong); }
.primary-btn.small { padding: 7px 12px; font-size: 0.76rem; }
.secondary-btn { border: 1px solid var(--line); background: var(--surface); color: var(--ink); }
.secondary-btn:hover { border-color: var(--primary); color: var(--primary); }
.text-btn { border: 0; background: transparent; color: var(--muted); padding-inline: 0; margin-bottom: 12px; }
.text-btn:hover { color: var(--primary); }
.product-grid, .feature-grid, .order-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; }
.product-card, .order-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--surface);
}
.product-card h3 { margin: 4px 0 0; font-size: 0.98rem; }
.product-art {
  display: flex;
  align-items: flex-end;
  min-height: 150px;
  padding: 10px;
  border-radius: 12px;
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.product-art.big { min-height: 300px; border-radius: 20px; }
.art-0 { background: linear-gradient(145deg, #7c3aed, #f59e0b); }
.art-1 { background: linear-gradient(145deg, #1f2937, #6d28d9); }
.art-2 { background: linear-gradient(145deg, #0e7490, #f472b6); }
.app[data-palette="emerald"] .art-0 { background: linear-gradient(145deg, #065f46, #6ee7b7); }
.app[data-palette="emerald"] .art-1 { background: linear-gradient(145deg, #064e3b, #34d399); }
.app[data-palette="emerald"] .art-2 { background: linear-gradient(145deg, #0f766e, #a7f3d0); }
.price { margin: 0; color: var(--primary); font-weight: 700; font-size: 0.9rem; }
.card-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
.card-actions .primary-btn, .card-actions .secondary-btn { flex: 1 1 auto; }
.muted { color: var(--muted); font-size: 0.86rem; margin: 0; }
.product-detail { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr); gap: 24px; align-items: start; padding-top: 8px; }
.product-detail h2 { margin: 0 0 6px; font-size: clamp(1.5rem, 4vw, 2.1rem); letter-spacing: -0.02em; }
.product-detail .price { font-size: 1.05rem; margin-bottom: 10px; }
.product-detail .primary-btn { margin-top: 16px; }
.cart-list { list-style: none; margin: 14px 0; padding: 0; display: grid; gap: 8px; }
.cart-list li { display: flex; align-items: center; gap: 10px; padding: 11px 13px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); font-size: 0.86rem; }
.cart-list li span:first-child { flex: 1; min-width: 0; }
.cart-list li span:nth-child(2) { color: var(--primary); font-weight: 700; }
.remove-btn { width: 30px; height: 30px; border: 0; border-radius: 999px; background: var(--soft); color: var(--primary); font-size: 1rem; cursor: pointer; }
.cart-summary { display: flex; justify-content: space-between; align-items: center; max-width: 380px; margin: 14px 0; padding-top: 12px; border-top: 1px solid var(--line); }
.notice { margin-top: 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--soft); color: var(--ink); font-size: 0.84rem; }
.login-card { display: grid; gap: 8px; max-width: 420px; margin-top: 14px; padding: 18px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); }
.login-card label { font-size: 0.78rem; font-weight: 650; }
.login-card input { width: 100%; min-height: 42px; padding: 8px 11px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--ink); font: inherit; font-size: 0.86rem; }
.login-card .primary-btn { margin-top: 6px; }
.hint { margin: 0; color: var(--muted); font-size: 0.76rem; }
.signed-badge { display: inline-flex; align-self: flex-start; margin: 6px 0 8px; padding: 6px 12px; border-radius: 999px; background: var(--soft); color: var(--primary); font-weight: 700; font-size: 0.84rem; }
.order-card h3 { margin: 2px 0; font-size: 0.95rem; }
.status-pill { display: inline-flex; align-self: flex-start; padding: 4px 10px; border-radius: 999px; background: var(--soft); color: var(--primary); font-size: 0.72rem; font-weight: 700; }
.tracking-card { max-width: 560px; padding: 18px; border: 1px solid var(--line); border-radius: 18px; background: var(--surface); }
.tracking-step { margin: 12px 0 6px; padding: 10px 12px; border-radius: 10px; background: var(--soft); font-weight: 700; font-size: 0.86rem; }
.site-footer { padding: 20px; text-align: center; color: var(--muted); font-size: 0.76rem; border-top: 1px solid var(--line); }
.app[data-minimal="true"] .hero { padding-block: 20px; }
.app[data-minimal="true"] .product-card { box-shadow: none; }
@media (max-width: 680px) {
  .site-header { flex-direction: column; align-items: flex-start; padding: 12px 14px; }
  .site-main { padding: 14px 14px 36px; }
  .hero { padding: 22px 0 18px; }
  .product-detail { grid-template-columns: 1fr; gap: 16px; }
  .product-art.big { min-height: 220px; }
  .product-grid, .feature-grid, .order-grid { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .view { animation: none; }
}
`

function buildPreviewFiles(locale: 'en' | 'ar', features: Features): Array<{ path: string; content: string }> {
  const copy = COPY[locale]
  const products = copy.productNames.map((name, index) => ({
    name,
    price: copy.prices[index],
    badge: copy.badges[index],
  }))
  const productCard = (product: (typeof products)[number], index: number) => `
        <article class="product-card">
          <div class="product-art art-${index}"><span>${product.badge}</span></div>
          <h3>${product.name}</h3>
          <p class="price">${copy.currency}${product.price}</p>
          <div class="card-actions">
            <button type="button" class="secondary-btn" data-product="${index}">${copy.details}</button>
            <button type="button" class="primary-btn small" data-add="${index}">${copy.add}</button>
          </div>
        </article>`

  const html = `
<div class="app" data-palette="${features.emerald ? 'emerald' : 'violet'}" data-minimal="${features.minimal ? 'true' : 'false'}">
  <header class="site-header">
    <button type="button" class="brand" data-nav="home">
      <span class="brand-mark">${copy.brandMark}</span>
      <span>${copy.brand}</span>
    </button>
    <nav class="site-nav" aria-label="${copy.navHome}">
      <button type="button" class="nav-link is-active" data-nav="home">${copy.navHome}</button>
      <button type="button" class="nav-link" data-nav="shop">${copy.navShop}</button>
      ${features.dashboard ? `<button type="button" class="nav-link" data-nav="dashboard">${copy.navDashboard}</button>` : ''}
      ${features.tracking ? `<button type="button" class="nav-link" data-nav="tracking">${copy.navTracking}</button>` : ''}
      <button type="button" class="nav-link" data-nav="account" id="account-nav">${copy.navAccount}</button>
      <button type="button" class="nav-link" data-nav="cart">${copy.navCart} <span class="cart-count" id="cart-count">0</span></button>
    </nav>
  </header>
  <main class="site-main">
    <section class="view" data-view="home">
      <div class="hero">
        <p class="eyebrow">${copy.eyebrow}</p>
        <h1>${copy.heroTitle}</h1>
        <p class="lede">${copy.heroBody}</p>
        <button type="button" class="primary-btn" data-nav="shop">${copy.shopCta}</button>
      </div>
      <div class="section-head">
        <h2>${copy.featuredTitle}</h2>
      </div>
      <div class="feature-grid">${products.map(productCard).join('')}
      </div>
    </section>
    <section class="view" data-view="shop" hidden>
      <div class="section-head">
        <div>
          <p class="eyebrow">${copy.eyebrow}</p>
          <h2>${copy.navShop}</h2>
        </div>
      </div>
      <div class="product-grid">${products.map(productCard).join('')}
      </div>
    </section>
    <section class="view" data-view="product" hidden>
      <button type="button" class="text-btn" data-nav="shop">← ${copy.back}</button>
      <div class="product-detail">
        <div class="product-art big art-0" id="product-art"></div>
        <div>
          <h2 id="product-name">${products[0].name}</h2>
          <p class="price" id="product-price">${copy.currency}${products[0].price}</p>
          <p class="muted">${copy.productBody}</p>
          <button type="button" class="primary-btn" id="product-add">${copy.add}</button>
        </div>
      </div>
    </section>
    <section class="view" data-view="cart" hidden>
      <p class="eyebrow">${copy.navCart}</p>
      <h2>${copy.cartTitle}</h2>
      <ul class="cart-list" id="cart-list"></ul>
      <p class="muted" id="cart-empty">${copy.cartEmpty}</p>
      <div class="cart-summary">
        <span>${copy.total}</span>
        <strong id="cart-total">${copy.currency}0</strong>
      </div>
      <button type="button" class="primary-btn" id="checkout-btn">${copy.checkout}</button>
      <p class="notice" id="checkout-note" hidden>${copy.checkoutNote}</p>
    </section>
    <section class="view" data-view="account" hidden>
      <p class="eyebrow">${copy.navAccountSigned}</p>
      <h2>${copy.accountTitle}</h2>
      <div id="account-signed" hidden>
        <p class="signed-badge" id="account-welcome">${copy.signedWelcome}</p>
        <p class="muted">${copy.accountBody}</p>
        <button type="button" class="secondary-btn" id="logout-btn">${copy.logout}</button>
      </div>
      <form class="login-card" id="login-form">
        <label for="login-email">${copy.email}</label>
        <input id="login-email" type="email" value="alex@example.com" autocomplete="off" />
        <label for="login-password">${copy.password}</label>
        <input id="login-password" type="password" value="demo1234" autocomplete="off" />
        <button type="button" class="primary-btn" id="login-submit">${copy.loginBtn}</button>
        <p class="hint">${copy.loginHint}</p>
      </form>
    </section>
    ${features.dashboard ? `
    <section class="view" data-view="dashboard" hidden>
      <p class="eyebrow">${copy.recentOrders}</p>
      <h2>${copy.dashboardTitle}</h2>
      <p class="lede">${copy.dashboardIntro}</p>
      <div class="order-grid">
        <article class="order-card">
          <span class="status-pill">${copy.orderOneStatus}</span>
          <h3>${copy.orderOne}</h3>
          <p class="muted">${copy.orderOneMeta}</p>
        </article>
        <article class="order-card">
          <span class="status-pill">${copy.orderTwoStatus}</span>
          <h3>${copy.orderTwo}</h3>
          <p class="muted">${copy.orderTwoMeta}</p>
        </article>
      </div>
    </section>` : ''}
    ${features.tracking ? `
    <section class="view" data-view="tracking" hidden>
      <p class="eyebrow">${copy.navTracking}</p>
      <h2>${copy.trackingTitle}</h2>
      <div class="tracking-card">
        <p class="muted">${copy.trackingIntro}</p>
        <p class="tracking-step">${copy.trackingStage}</p>
        <p class="muted">${copy.trackingBody}</p>
      </div>
    </section>` : ''}
  </main>
  <footer class="site-footer"><p>${copy.footer}</p></footer>
</div>`

  const script = `(function () {
  'use strict';
  var products = ${JSON.stringify(products)};
  var copy = ${JSON.stringify(copy)};
  var cart = [];
  var selected = 0;
  var signedIn = false;

  function byId(id) { return document.getElementById(id); }
  function formatPrice(value) { return copy.currency + String(value); }

  function renderCart() {
    var list = byId('cart-list');
    var empty = byId('cart-empty');
    var count = byId('cart-count');
    var total = byId('cart-total');
    if (count) count.textContent = String(cart.length);
    if (!list) return;
    list.innerHTML = '';
    for (var i = 0; i < cart.length; i += 1) {
      var li = document.createElement('li');
      var name = document.createElement('span');
      name.textContent = cart[i].name;
      var price = document.createElement('span');
      price.textContent = formatPrice(cart[i].price);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'remove-btn';
      remove.setAttribute('data-remove', String(i));
      remove.setAttribute('aria-label', copy.remove + ': ' + cart[i].name);
      remove.textContent = '\\u00d7';
      li.appendChild(name);
      li.appendChild(price);
      li.appendChild(remove);
      list.appendChild(li);
    }
    if (empty) {
      if (cart.length > 0) empty.setAttribute('hidden', '');
      else empty.removeAttribute('hidden');
    }
    var sum = 0;
    for (var j = 0; j < cart.length; j += 1) sum += cart[j].price;
    if (total) total.textContent = formatPrice(sum);
  }

  function renderAccount() {
    var signed = byId('account-signed');
    var form = byId('login-form');
    var nav = byId('account-nav');
    if (signed) {
      if (signedIn) signed.removeAttribute('hidden');
      else signed.setAttribute('hidden', '');
    }
    if (form) {
      if (signedIn) form.setAttribute('hidden', '');
      else form.removeAttribute('hidden');
    }
    if (nav) nav.textContent = signedIn ? copy.navAccountSigned : copy.navAccount;
  }

  function showView(name) {
    var views = document.querySelectorAll('.view');
    var found = false;
    for (var i = 0; i < views.length; i += 1) {
      var view = views[i];
      if (view.getAttribute('data-view') === name) {
        view.removeAttribute('hidden');
        found = true;
      } else {
        view.setAttribute('hidden', '');
      }
    }
    if (!found) return;
    var links = document.querySelectorAll('.nav-link');
    for (var j = 0; j < links.length; j += 1) {
      if (links[j].getAttribute('data-nav') === name) links[j].classList.add('is-active');
      else links[j].classList.remove('is-active');
    }
    renderCart();
    renderAccount();
  }

  function selectProduct(index) {
    var item = products[index];
    if (!item) return;
    selected = index;
    var name = byId('product-name');
    var price = byId('product-price');
    var art = byId('product-art');
    if (name) name.textContent = item.name;
    if (price) price.textContent = formatPrice(item.price);
    if (art) art.className = 'product-art big art-' + String(index);
    showView('product');
  }

  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-nav],[data-add],[data-product],[data-remove]') : null;
    if (!target) return;
    if (target.hasAttribute('data-nav')) {
      event.preventDefault();
      showView(target.getAttribute('data-nav'));
      return;
    }
    if (target.hasAttribute('data-add')) {
      var addIndex = Number(target.getAttribute('data-add'));
      if (products[addIndex]) {
        cart.push({ name: products[addIndex].name, price: products[addIndex].price });
        renderCart();
      }
      return;
    }
    if (target.hasAttribute('data-product')) {
      selectProduct(Number(target.getAttribute('data-product')));
      return;
    }
    if (target.hasAttribute('data-remove')) {
      var removeIndex = Number(target.getAttribute('data-remove'));
      if (removeIndex >= 0 && removeIndex < cart.length) {
        cart.splice(removeIndex, 1);
        renderCart();
      }
    }
  });

  var productAdd = byId('product-add');
  if (productAdd) {
    productAdd.addEventListener('click', function () {
      if (products[selected]) {
        cart.push({ name: products[selected].name, price: products[selected].price });
        renderCart();
      }
    });
  }

  var checkout = byId('checkout-btn');
  if (checkout) {
    checkout.addEventListener('click', function () {
      var note = byId('checkout-note');
      if (note) note.removeAttribute('hidden');
    });
  }

  function submitLogin() {
    var email = byId('login-email');
    var pass = byId('login-password');
    if (email && pass && email.value.trim() && pass.value.trim()) {
      signedIn = true;
      renderAccount();
    }
  }

  var loginForm = byId('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', function (event) {
      event.preventDefault();
      submitLogin();
    });
  }
  var loginSubmit = byId('login-submit');
  if (loginSubmit) {
    loginSubmit.addEventListener('click', submitLogin);
  }

  var logout = byId('logout-btn');
  if (logout) {
    logout.addEventListener('click', function () {
      signedIn = false;
      renderAccount();
    });
  }

  showView('home');
})();`

  return [
    { path: 'index.html', content: html.trim() },
    { path: 'styles.css', content: PREVIEW_CSS.trim() },
    { path: 'app.js', content: script },
  ]
}

function createBackend(): MockBackend {
  return {
    user: {
      id: USER_ID,
      email: 'builder.tester@example.com',
      full_name: 'Builder Tester',
    },
    projects: new Map(),
    versions: [],
    files: [],
    versionFeatures: new Map(),
    uploads: [],
    builderRequests: [],
    failNextGenerate: null,
    failNextApprove: null,
  }
}

function authSession(user: MockBackend['user']) {
  const nowSeconds = Math.floor(Date.now() / 1000)
  return {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    token_type: 'bearer',
    expires_in: 3600 * 24,
    expires_at: nowSeconds + 3600 * 24,
    user: {
      id: user.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: user.email,
      email_confirmed_at: NOW,
      phone: '',
      confirmed_at: NOW,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: { full_name: user.full_name },
      identities: [],
      created_at: NOW,
      updated_at: NOW,
      is_anonymous: false,
    },
  }
}

function json(route: Route, status: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  return route.fulfill({
    status,
    headers: { ...CORS_HEADERS, ...extraHeaders },
    body: JSON.stringify(body),
  })
}

function errorResponse(route: Route, failure: FailurePlan) {
  return json(route, failure.status, { error: failure.error, code: failure.code })
}

function nextVersionId(versionNumber: number): string {
  return `33333333-3333-4333-8333-${String(versionNumber).padStart(12, '0')}`
}

function nextFileId(index: number): string {
  return `44444444-4444-4444-8444-${String(index).padStart(12, '0')}`
}

function featuresFor(base: Features | undefined, instruction: string): Features {
  const text = instruction.toLowerCase()
  return {
    dashboard:
      Boolean(base?.dashboard) || /dashboard|account|login|لوحة|حساب/.test(text),
    tracking:
      Boolean(base?.tracking) || /tracking|track order|تتبع/.test(text),
    emerald:
      Boolean(base?.emerald) || /emerald|green|أخضر/.test(text),
    minimal:
      Boolean(base?.minimal) || /minimal|cleaner|بسيط|أبسط/.test(text),
  }
}

function latestVersion(backend: MockBackend, projectId: string): MockVersion | null {
  const versions = backend.versions
    .filter((version) => version.project_id === projectId)
    .sort((left, right) => right.version_number - left.version_number)
  return versions[0] ?? null
}

function findVersion(backend: MockBackend, projectId: string, versionId: string): MockVersion | null {
  return (
    backend.versions.find(
      (version) => version.project_id === projectId && version.id === versionId,
    ) ?? null
  )
}

function buildVersion(
  backend: MockBackend,
  project: MockProject,
  options: {
    locale: 'en' | 'ar'
    features: Features
    versionNumber: number
    instruction: string | null
    changeSummary: string
    sourceVersionId: string | null
    status?: MockVersion['status']
  },
): MockVersion {
  const copy = COPY[options.locale]
  const createdAt = new Date(Date.now() + options.versionNumber * 1000).toISOString()
  const version: MockVersion = {
    id: nextVersionId(options.versionNumber),
    project_id: project.id,
    user_id: USER_ID,
    version_number: options.versionNumber,
    title: copy.brand,
    summary:
      options.locale === 'ar'
        ? 'متجر ملابس إلكتروني متكامل مع كتالوج وتفاصيل منتجات وسلة شراء وحساب تجريبي.'
        : 'A polished online clothing store with a catalogue, product details, cart and demo account.',
    analysis: {
      language: options.locale,
      title: copy.brand,
      tagline: copy.heroBody,
      summary: copy.footer,
      pages: [
        'home',
        'shop',
        'product',
        'cart',
        'account',
        ...(options.features.dashboard ? ['dashboard'] : []),
        ...(options.features.tracking ? ['tracking'] : []),
      ],
      changeSummary: options.changeSummary,
      design: {
        primary: options.features.emerald ? '#065f46' : '#6d28d9',
        secondary: options.features.emerald ? '#064e3b' : '#111827',
        accent: options.features.emerald ? '#10b981' : '#22d3ee',
        mood: options.features.minimal ? 'minimal' : 'editorial',
      },
    },
    files: buildPreviewFiles(options.locale, options.features),
    change_summary: options.changeSummary,
    instruction: options.instruction,
    rejection_feedback: null,
    source_version_id: options.sourceVersionId,
    status: options.status ?? 'pending',
    created_at: createdAt,
    updated_at: createdAt,
  }
  backend.versionFeatures.set(version.id, options.features)
  return version
}

async function handleBuilderAction(route: Route, backend: MockBackend) {
  const request = route.request()
  const authorization = request.headers()['authorization'] ?? ''
  let body: Record<string, unknown>
  try {
    body = JSON.parse(request.postData() ?? '{}') as Record<string, unknown>
  } catch {
    return errorResponse(route, {
      status: 400,
      code: 'invalid_input',
      error: 'Invalid request.',
    })
  }
  backend.builderRequests.push({ body, authorization })

  if (!authorization.toLowerCase().startsWith('bearer ')) {
    return errorResponse(route, {
      status: 401,
      code: 'unauthorized',
      error: 'Please sign in to build a preview.',
    })
  }

  const action = String(body.action ?? '')
  if (action === 'generate') {
    if (backend.failNextGenerate) {
      const failure = backend.failNextGenerate
      backend.failNextGenerate = null
      return errorResponse(route, failure)
    }

    await new Promise((resolve) => setTimeout(resolve, 650))

    const projectId = typeof body.projectId === 'string' ? body.projectId : ''
    const instruction = typeof body.instruction === 'string' ? body.instruction.trim() : ''
    const idea = typeof body.idea === 'string' ? body.idea.trim() : ''

    let project = projectId ? backend.projects.get(projectId) ?? null : null
    if (projectId && (!project || project.client_id !== USER_ID)) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Project not found.',
      })
    }

    let base: MockVersion | null = null
    if (project) {
      const baseVersionId = typeof body.baseVersionId === 'string' ? body.baseVersionId : ''
      base = baseVersionId
        ? findVersion(backend, project.id, baseVersionId)
        : latestVersion(backend, project.id)
      if (baseVersionId && !base) {
        return errorResponse(route, {
          status: 404,
          code: 'not_found',
          error: 'Preview version not found.',
        })
      }
      if (base && instruction.length < 2) {
        return errorResponse(route, {
          status: 400,
          code: 'invalid_input',
          error: 'Describe the change you want before generating a new version.',
        })
      }
    } else if (idea.length < 1) {
      return errorResponse(route, {
        status: 400,
        code: 'invalid_input',
        error: 'Describe your idea before creating a preview.',
      })
    }

    if (!project) {
      project = {
        id: PROJECT_ID,
        client_id: USER_ID,
        title: COPY[/[\u0600-\u06ff]/.test(idea) ? 'ar' : 'en'].brand,
        description: idea.slice(0, 2000),
        status: 'planning',
        approved_at: null,
        approved_version_id: null,
        created_at: NOW,
        updated_at: NOW,
      }
      backend.projects.set(project.id, project)
    }

    const baseFeatures = base ? backend.versionFeatures.get(base.id) : undefined
    const locale: 'en' | 'ar' =
      base?.analysis.language ?? (/[\u0600-\u06ff]/.test(idea) ? 'ar' : 'en')
    const features = featuresFor(baseFeatures, instruction)
    const versionNumber =
      Math.max(
        0,
        ...backend.versions
          .filter((version) => version.project_id === project.id)
          .map((version) => version.version_number),
      ) + 1
    const changeSummary = base
      ? `Applied: ${instruction}`.slice(0, 1000)
      : locale === 'ar'
        ? 'تم إنشاء واجهة المتجر الأولية.'
        : 'Generated the initial storefront prototype.'
    const version = buildVersion(backend, project, {
      locale,
      features,
      versionNumber,
      instruction: instruction || null,
      changeSummary,
      sourceVersionId: base?.id ?? null,
    })
    backend.versions.push(version)
    project.updated_at = version.created_at
    return json(route, 200, { project, version })
  }

  if (action === 'revert') {
    await new Promise((resolve) => setTimeout(resolve, 250))
    const projectId = typeof body.projectId === 'string' ? body.projectId : ''
    const versionId = typeof body.versionId === 'string' ? body.versionId : ''
    const project = backend.projects.get(projectId)
    if (!project || project.client_id !== USER_ID) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Project not found.',
      })
    }
    const source = findVersion(backend, project.id, versionId)
    if (!source) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Preview version not found.',
      })
    }
    const sourceFeatures = backend.versionFeatures.get(source.id) ?? {
      dashboard: false,
      tracking: false,
      emerald: false,
      minimal: false,
    }
    const versionNumber =
      Math.max(
        ...backend.versions
          .filter((version) => version.project_id === project.id)
          .map((version) => version.version_number),
      ) + 1
    const version = buildVersion(backend, project, {
      locale: source.analysis.language,
      features: { ...sourceFeatures },
      versionNumber,
      instruction: null,
      changeSummary: `Restored from v${source.version_number}`,
      sourceVersionId: source.id,
    })
    backend.versions.push(version)
    project.updated_at = version.created_at
    return json(route, 200, { project, version })
  }

  if (action === 'reject') {
    await new Promise((resolve) => setTimeout(resolve, 250))
    const projectId = typeof body.projectId === 'string' ? body.projectId : ''
    const versionId = typeof body.versionId === 'string' ? body.versionId : ''
    const feedback = typeof body.feedback === 'string' ? body.feedback.trim() : ''
    const project = backend.projects.get(projectId)
    if (!project || project.client_id !== USER_ID) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Project not found.',
      })
    }
    const version = findVersion(backend, project.id, versionId)
    if (!version) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Preview version not found.',
      })
    }
    if (version.status === 'approved' || project.approved_version_id === version.id) {
      return errorResponse(route, {
        status: 409,
        code: 'version_locked',
        error: 'Approved versions cannot be rejected.',
      })
    }
    version.status = 'rejected'
    version.rejection_feedback = feedback || null
    version.updated_at = new Date().toISOString()
    project.updated_at = version.updated_at
    return json(route, 200, { project, version })
  }

  if (action === 'approve') {
    if (backend.failNextApprove) {
      const failure = backend.failNextApprove
      backend.failNextApprove = null
      return errorResponse(route, failure)
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
    const projectId = typeof body.projectId === 'string' ? body.projectId : ''
    const versionId = typeof body.versionId === 'string' ? body.versionId : ''
    const project = backend.projects.get(projectId)
    if (!project || project.client_id !== USER_ID) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Project not found.',
      })
    }
    const version = findVersion(backend, project.id, versionId)
    if (!version) {
      return errorResponse(route, {
        status: 404,
        code: 'not_found',
        error: 'Preview version not found.',
      })
    }
    if (version.status === 'rejected') {
      return errorResponse(route, {
        status: 409,
        code: 'version_locked',
        error: 'Rejected versions cannot be approved.',
      })
    }
    if (project.approved_version_id === version.id && version.status === 'approved') {
      return json(route, 200, { project, version, alreadyApproved: true })
    }

    const nowIso = new Date().toISOString()
    const storagePath = `${USER_ID}/${project.id}/preview-v${version.version_number}-mock1234.zip`
    const fileRow: MockFileRow = {
      id: nextFileId(backend.files.length + 1),
      project_id: project.id,
      user_id: USER_ID,
      storage_path: storagePath,
      file_name: `project-preview-v${version.version_number}.zip`,
      created_at: nowIso,
    }
    backend.uploads.push({
      path: storagePath,
      bytes: version.files.reduce((sum, file) => sum + file.content.length, 0) + 512,
      contentType: 'application/zip',
    })
    backend.files.push(fileRow)
    version.status = 'approved'
    version.updated_at = nowIso
    project.status = 'in_progress'
    project.approved_version_id = version.id
    project.approved_at = nowIso
    project.updated_at = nowIso
    return json(route, 200, { project, version, file: fileRow })
  }

  return errorResponse(route, {
    status: 400,
    code: 'invalid_input',
    error: 'Invalid request fields.',
  })
}

async function handleRest(route: Route, backend: MockBackend) {
  const request = route.request()
  const url = new URL(request.url())
  const table = url.pathname.replace(/^\/rest\/v1\//, '')
  const params = url.searchParams
  let rows: Array<Record<string, unknown>> = []

  if (table === 'projects') {
    rows = [...backend.projects.values()] as unknown as Array<Record<string, unknown>>
  } else if (table === 'project_preview_versions') {
    rows = [...backend.versions] as unknown as Array<Record<string, unknown>>
  } else if (table === 'project_files') {
    rows = [...backend.files] as unknown as Array<Record<string, unknown>>
  }

  const idFilter = params.get('id')
  if (idFilter?.startsWith('eq.')) {
    const id = decodeURIComponent(idFilter.slice(3))
    rows = rows.filter((row) => row.id === id)
  }
  const projectFilter = params.get('project_id')
  if (projectFilter?.startsWith('eq.')) {
    const projectId = decodeURIComponent(projectFilter.slice(3))
    rows = rows.filter((row) => row.project_id === projectId)
  }
  const clientFilter = params.get('client_id')
  if (clientFilter?.startsWith('eq.')) {
    const clientId = decodeURIComponent(clientFilter.slice(3))
    rows = rows.filter((row) => row.client_id === clientId)
  }
  const recipientFilter = params.get('recipient_id')
  if (recipientFilter?.startsWith('eq.')) {
    const recipientId = decodeURIComponent(recipientFilter.slice(3))
    rows = rows.filter((row) => row.recipient_id === recipientId)
  }

  const order = params.get('order')
  if (order) {
    const [field, direction] = order.split('.')
    rows = [...rows].sort((left, right) => {
      const leftValue = left[field]
      const rightValue = right[field]
      if (typeof leftValue === 'number' && typeof rightValue === 'number') {
        return direction === 'desc' ? rightValue - leftValue : leftValue - rightValue
      }
      const compared = String(leftValue ?? '').localeCompare(String(rightValue ?? ''))
      return direction === 'desc' ? -compared : compared
    })
  }

  const limit = params.get('limit')
  if (limit) {
    const parsed = Number.parseInt(limit, 10)
    if (Number.isFinite(parsed) && parsed >= 0) {
      rows = rows.slice(0, parsed)
    }
  }

  const accept = request.headers()['accept'] ?? ''
  const wantsSingle = accept.includes('application/vnd.pgrst.object+json')
  if (wantsSingle) {
    if (rows.length !== 1) {
      return json(route, 406, {
        code: 'PGRST116',
        message: 'JSON object requested, multiple (or no) rows returned',
        details: `The result contains ${rows.length} rows`,
      })
    }
    return json(route, 200, rows[0])
  }
  return json(route, 200, rows)
}

async function handleSupabaseRequest(route: Route, backend: MockBackend) {
  const request = route.request()
  if (request.method() === 'OPTIONS') {
    return route.fulfill({ status: 204, headers: CORS_HEADERS })
  }
  const url = new URL(request.url())
  const path = url.pathname

  if (path.startsWith('/rest/v1/')) {
    return handleRest(route, backend)
  }

  if (path.startsWith('/functions/v1/')) {
    const name = path.slice('/functions/v1/'.length)
    if (name === 'project-builder') {
      return handleBuilderAction(route, backend)
    }
    if (name === 'submit-project-request') {
      if (request.method() === 'GET') {
        return json(route, 200, { formTicket: 'mock-form-ticket' })
      }
      return json(route, 200, { reference: 'REQUEST-MOCK-0001' })
    }
    if (name === 'save-idea-submission') {
      return json(route, 200, { reference: 'IDEA-MOCK-0001' })
    }
    if (name === 'verify-turnstile') {
      return json(route, 200, { success: true })
    }
    return json(route, 200, {})
  }

  if (path.startsWith('/auth/v1/')) {
    if (path.endsWith('/user')) {
      return json(route, 200, authSession(backend.user).user)
    }
    return json(route, 200, {})
  }

  if (path.startsWith('/storage/v1/')) {
    if (path.includes('/object/sign/')) {
      return json(route, 200, {
        signedURL: `${SUPABASE_ORIGIN}/storage/v1/object/public/project-files/mock.zip`,
      })
    }
    return json(route, 200, {})
  }

  return json(route, 200, {})
}

async function installMockBackend(page: Page, backend: MockBackend) {
  await page.routeWebSocket(/\/realtime\/v1\/websocket/, (ws) => {
    ws.onMessage((message) => {
      if (typeof message !== 'string') return
      try {
        const parsed = JSON.parse(message) as {
          topic?: string
          event?: string
          ref?: string | null
        }
        if (parsed.event === 'phx_join' || parsed.event === 'heartbeat') {
          ws.send(
            JSON.stringify({
              topic: parsed.event === 'heartbeat' ? 'phoenix' : parsed.topic,
              event: 'phx_reply',
              payload: { status: 'ok', response: {} },
              ref: parsed.ref ?? null,
            }),
          )
        }
      } catch {
        // Ignore non-JSON frames.
      }
    })
  })
  await page.route(`${SUPABASE_ORIGIN}/**`, (route) => handleSupabaseRequest(route, backend))
}

async function seedBrowser(
  page: Page,
  backend: MockBackend,
  options: { signedIn?: boolean } = {},
) {
  const signedIn = options.signedIn ?? true
  const session = authSession(backend.user)
  await page.addInitScript(
    ({ storageKey, sessionValue, signedInFlag }) => {
      try {
        window.sessionStorage.setItem('arcorbit-intro-seen', 'true')
        window.sessionStorage.removeItem('arcorbit-idea-submission-last-submit')
        window.localStorage.setItem('arcorbit-cookie-notice', 'seen')
        if (signedInFlag) {
          window.localStorage.setItem(storageKey, JSON.stringify(sessionValue))
        } else {
          window.localStorage.removeItem(storageKey)
        }
      } catch {
        // Ignore storage restrictions.
      }
      window.turnstile = {
        render(_container: HTMLElement, turnstileOptions: { callback: (token: string) => void }) {
          window.setTimeout(() => turnstileOptions.callback('mock-turnstile-token'), 0)
          return 'mock-widget'
        },
        remove() {},
      }
    },
    { storageKey: AUTH_STORAGE_KEY, sessionValue: session, signedInFlag: signedIn },
  )
}

function trackPageErrors(page: Page) {
  const consoleErrors: string[] = []
  const failedRequests: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text()
      if (/favicon/i.test(text)) return
      if (/Failed to load resource: the server responded with a status of (?:429|503)/.test(text)) return
      consoleErrors.push(text)
    }
  })
  page.on('pageerror', (err) => {
    consoleErrors.push(String(err.message || err))
  })
  page.on('requestfailed', (req) => {
    const failure = req.failure()?.errorText ?? ''
    if (/ERR_ABORTED/i.test(failure)) return
    const url = req.url()
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      failedRequests.push(`${failure} ${url}`)
    }
  })
  return { consoleErrors, failedRequests }
}

function previewFrame(page: Page) {
  return page.frameLocator('iframe[sandbox="allow-scripts"]')
}

async function assertNoHorizontalOverflow(page: Page, label: string) {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }))
  expect(widths.scroll, `${label} should not scroll sideways`).toBeLessThanOrEqual(
    widths.client + 2,
  )
}

test.describe('project builder full flow', () => {
  test.skip(
    () => test.info().project.name !== 'desktop-1280-chromium',
    'The full builder journey runs once on desktop Chromium.',
  )

  test('turns an idea into an interactive preview, refines, versions, approves and continues', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const backend = createBackend()
    const issues = trackPageErrors(page)
    await installMockBackend(page, backend)
    await seedBrowser(page, backend)

    await page.goto('/?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').first()).toBeVisible()

    const idea = 'I want to create an online clothing store called Aurora Threads.'
    await page.locator('#idea-input').fill(idea)
    await page.waitForTimeout(3400)
    await page.getByRole('button', { name: 'Open the gate' }).click()

    const createButton = page.getByRole('button', { name: 'Create preview' })
    await expect(createButton).toBeVisible()
    await createButton.click()

    await expect(
      page.locator('[role="status"]').filter({ hasText: 'Designing your live prototype' }),
    ).toBeVisible()

    const frame = previewFrame(page)
    await expect(frame.getByRole('button', { name: 'Shop', exact: true })).toBeVisible()
    expect(backend.builderRequests).toHaveLength(1)
    expect(backend.builderRequests[0].authorization.toLowerCase()).toMatch(/^bearer /)
    expect(backend.projects.size).toBe(1)
    expect(backend.versions).toHaveLength(1)
    expect(backend.versions[0].status).toBe('pending')

    // Interactive generated prototype: navigation, product detail, cart, demo login.
    await expect(frame.locator('.app')).toHaveAttribute('data-palette', 'violet')
    const v1HeaderColor = await frame
      .locator('.site-header')
      .evaluate((element) => window.getComputedStyle(element).backgroundColor)

    await frame.getByRole('button', { name: 'Shop', exact: true }).click()
    await expect(frame.locator('[data-view="shop"]')).toBeVisible()
    await frame.locator('[data-view="shop"] [data-add="0"]').click()
    await expect(frame.locator('#cart-count')).toHaveText('1')

    await frame.locator('[data-view="shop"] [data-product="1"]').click()
    await expect(frame.locator('[data-view="product"]')).toBeVisible()
    await expect(frame.locator('#product-name')).toHaveText('Nocturne Wool Coat')
    await frame.locator('#product-add').click()
    await expect(frame.locator('#cart-count')).toHaveText('2')

    await frame.locator('[data-nav="cart"]').click()
    await expect(frame.locator('[data-view="cart"]')).toBeVisible()
    await expect(frame.locator('#cart-list li')).toHaveCount(2)
    await expect(frame.locator('#cart-list')).toContainText('Aurelia Linen Dress')
    await expect(frame.locator('#cart-list')).toContainText('Nocturne Wool Coat')
    await frame.locator('#checkout-btn').click()
    await expect(frame.locator('#checkout-note')).toBeVisible()

    await frame.locator('[data-nav="account"]').click()
    await expect(frame.locator('[data-view="account"]')).toBeVisible()
    await frame.locator('#login-email').fill('alex@example.com')
    await frame.locator('#login-password').fill('demo1234')
    await frame.locator('#login-submit').click()
    await expect(frame.locator('#account-signed')).toBeVisible()
    await expect(frame.locator('#account-welcome')).toHaveText('Welcome back, Alex')
    await expect(frame.locator('#login-form')).toBeHidden()
    await expect(frame.locator('#cart-count')).toHaveText('2')

    // Preview size modes.
    const iframe = page.locator('iframe[sandbox="allow-scripts"]')
    const initialWidth = (await iframe.boundingBox())?.width ?? 0
    expect(initialWidth).toBeGreaterThan(600)
    await page.getByRole('button', { name: 'Tablet', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Tablet', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect
      .poll(async () => (await iframe.boundingBox())?.width ?? 9999)
      .toBeLessThanOrEqual(768)
    await page.getByRole('button', { name: 'Mobile', exact: true }).click()
    await expect
      .poll(async () => (await iframe.boundingBox())?.width ?? 9999)
      .toBeLessThanOrEqual(390)
    await page.getByRole('button', { name: 'Desktop', exact: true }).click()
    await expect
      .poll(async () => (await iframe.boundingBox())?.width ?? 0)
      .toBeGreaterThan(600)

    // Follow-up instruction creates v2 and preserves working interactions.
    const instruction = 'Add a member dashboard with recent orders and switch the palette to emerald green.'
    await page.locator('#builder-instruction').fill(instruction)
    await page.getByRole('button', { name: 'Generate updated preview' }).click()
    await expect(
      page.locator('[role="status"]').filter({ hasText: 'Designing your live prototype' }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Preview v2' })).toBeVisible()

    expect(backend.projects.size).toBe(1)
    expect(backend.versions).toHaveLength(2)
    expect(backend.builderRequests[1].body).toMatchObject({
      action: 'generate',
      projectId: PROJECT_ID,
      baseVersionId: backend.versions[0].id,
      instruction,
    })
    expect(backend.versions[1].instruction).toBe(instruction)
    expect(backend.versions[1].status).toBe('pending')

    await expect(frame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(frame.locator('.app')).toHaveAttribute('data-palette', 'emerald')
    const v2HeaderColor = await frame
      .locator('.site-header')
      .evaluate((element) => window.getComputedStyle(element).backgroundColor)
    expect(v2HeaderColor).not.toBe(v1HeaderColor)

    await frame.locator('[data-nav="account"]').click()
    await frame.locator('#login-email').fill('alex@example.com')
    await frame.locator('#login-password').fill('demo1234')
    await frame.locator('#login-submit').click()
    await expect(frame.locator('#account-welcome')).toHaveText('Welcome back, Alex')
    await frame.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await expect(frame.locator('[data-view="dashboard"]')).toBeVisible()
    await expect(frame.locator('[data-view="dashboard"]')).toContainText('Recent orders')
    await expect(frame.locator('[data-view="dashboard"]')).toContainText('Wool blend coat')
    await frame.getByRole('button', { name: 'Shop', exact: true }).click()
    await frame.locator('[data-view="shop"] [data-add="0"]').click()
    await expect(frame.locator('#cart-count')).toHaveText('1')

    // Versions panel: restore v1 as v3, switch between versions.
    const versionsPanel = page.locator('section[aria-labelledby="builder-versions-heading"]')
    await expect(versionsPanel.locator('li')).toHaveCount(2)
    const v1Row = versionsPanel.locator('li').filter({ hasText: 'Preview v1' })
    await v1Row.getByRole('button', { name: /Restore/ }).click()
    await expect(page.getByRole('heading', { name: 'Preview v3' })).toBeVisible()
    await expect(versionsPanel.locator('li')).toHaveCount(3)
    expect(backend.versions).toHaveLength(3)
    expect(backend.versions[2]).toMatchObject({
      version_number: 3,
      source_version_id: backend.versions[0].id,
      status: 'pending',
    })
    expect(backend.versions[2].change_summary).toBe('Restored from v1')
    await expect(page.getByText('Restored from v1').first()).toBeVisible()
    await expect(frame.getByRole('button', { name: 'Dashboard', exact: true })).toHaveCount(0)
    await expect(frame.getByRole('button', { name: 'Shop', exact: true })).toBeVisible()

    const v2Row = versionsPanel.locator('li').filter({ hasText: 'Preview v2' })
    await v2Row.locator('button[aria-pressed]').click()
    await expect(page.getByRole('heading', { name: 'Preview v2' })).toBeVisible()
    await expect(frame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(frame.locator('.app')).toHaveAttribute('data-palette', 'emerald')

    // Reject v3 with feedback, then regenerate from that feedback.
    const v3Row = versionsPanel.locator('li').filter({ hasText: 'Preview v3' })
    await v3Row.locator('button[aria-pressed]').click()
    await expect(page.getByRole('heading', { name: 'Preview v3' })).toBeVisible()
    await page.getByRole('button', { name: 'Reject design' }).click()
    const rejection = 'Bring back the dashboard, use the emerald palette, and keep the hero minimal.'
    await page.locator('#builder-reject-feedback').fill(rejection)
    await page.getByRole('button', { name: 'Confirm rejection' }).click()

    await expect(page.getByText('Rejected', { exact: true }).first()).toBeVisible()
    await expect(page.locator('#builder-instruction')).toHaveValue(rejection)
    await expect(
      page.getByRole('button', { name: 'Approve Project & Begin Development' }),
    ).toBeDisabled()
    const rejectedVersion = backend.versions.find((version) => version.version_number === 3)
    expect(rejectedVersion?.status).toBe('rejected')
    expect(rejectedVersion?.rejection_feedback).toBe(rejection)

    await page.locator('#builder-instruction').fill(rejection)
    await page.getByRole('button', { name: 'Generate updated preview' }).click()
    await expect(page.getByRole('heading', { name: 'Preview v4' })).toBeVisible()
    await expect(versionsPanel.locator('li')).toHaveCount(4)
    expect(backend.versions).toHaveLength(4)
    expect(backend.versions[3]).toMatchObject({
      version_number: 4,
      instruction: rejection,
      status: 'pending',
    })
    await expect(frame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(frame.locator('.app')).toHaveAttribute('data-palette', 'emerald')
    await expect(frame.locator('.app')).toHaveAttribute('data-minimal', 'true')

    // Approval failure is surfaced with a retry that completes the approval.
    backend.failNextApprove = {
      status: 503,
      code: 'unavailable',
      error: 'The project could not be approved.',
    }
    await page.getByRole('button', { name: 'Approve Project & Begin Development' }).click()
    const approvalError = page
      .locator('[role="alert"]')
      .filter({ hasText: 'This service is temporarily unavailable.' })
    await expect(approvalError).toBeVisible()
    expect(backend.projects.get(PROJECT_ID)?.status).toBe('planning')
    expect(backend.versions[3].status).toBe('pending')

    await approvalError.getByRole('button', { name: 'Try again' }).click()
    const approvalBanner = page
      .locator('[role="status"]')
      .filter({ hasText: 'Preview v4 is approved' })
    await expect(approvalBanner).toBeVisible()

    const approvedVersion = backend.versions.find((version) => version.version_number === 4)
    expect(approvedVersion?.status).toBe('approved')
    expect(backend.projects.get(PROJECT_ID)).toMatchObject({
      status: 'in_progress',
      approved_version_id: approvedVersion?.id,
    })
    expect(backend.projects.get(PROJECT_ID)?.approved_at).toBeTruthy()
    expect(backend.files).toHaveLength(1)
    expect(backend.files[0].file_name).toBe('project-preview-v4.zip')
    expect(backend.uploads).toHaveLength(1)
    expect(backend.uploads[0].contentType).toBe('application/zip')
    expect(backend.uploads[0].bytes).toBeGreaterThan(500)
    await expect(page.getByRole('button', { name: 'Approved', exact: true })).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Reject design' })).toHaveCount(0)
    await expect(
      page.getByText('This is the approved version for your project. Development begins from these files.'),
    ).toBeVisible()

    // Earlier previews remain accessible after approval.
    await v2Row.locator('button[aria-pressed]').click()
    await expect(page.getByRole('heading', { name: 'Preview v2' })).toBeVisible()
    await expect(frame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await approvalBanner.getByRole('link', { name: 'Go to project' }).click()

    // Project page shows the approved live preview, status and approved files.
    await expect(page).toHaveURL(new RegExp(`/portal/projects/${PROJECT_ID}$`))
    await expect(page.getByRole('heading', { name: 'Aurora Threads' }).first()).toBeVisible()
    await expect(page.getByText('In progress').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Live prototype' })).toBeVisible()
    await expect(page.getByText('project-preview-v4.zip')).toBeVisible()
    await expect(page.locator('[role="progressbar"]')).toHaveAttribute('aria-valuenow', '0')
    const portalFrame = previewFrame(page)
    await expect(portalFrame.getByRole('button', { name: 'Shop', exact: true })).toBeVisible()
    await expect(portalFrame.locator('.app')).toHaveAttribute('data-palette', 'emerald')
    await portalFrame.locator('[data-nav="account"]').click()
    await portalFrame.locator('#login-email').fill('alex@example.com')
    await portalFrame.locator('#login-password').fill('demo1234')
    await portalFrame.locator('#login-submit').click()
    await expect(portalFrame.locator('#account-welcome')).toHaveText('Welcome back, Alex')
    await portalFrame.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await expect(portalFrame.locator('[data-view="dashboard"]')).toBeVisible()

    // Continue development from the approved project in the builder.
    await page.getByRole('link', { name: 'Open in builder' }).click()
    await expect(page).toHaveURL(new RegExp(`/portal/builder\\?project=${PROJECT_ID}`))
    await expect(page.getByRole('heading', { name: 'Aurora Threads' }).first()).toBeVisible()
    await expect(
      page.getByText('This is the approved version for your project. Development begins from these files.'),
    ).toBeVisible()
    const builderFrame = previewFrame(page)
    await expect(builderFrame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()

    const nextInstruction = 'Add an order tracking section.'
    await page.locator('#builder-instruction').fill(nextInstruction)
    await page.getByRole('button', { name: 'Generate updated preview' }).click()
    await expect(page.getByRole('heading', { name: 'Preview v5' })).toBeVisible()
    expect(backend.versions).toHaveLength(5)
    expect(backend.versions[4]).toMatchObject({
      version_number: 5,
      status: 'pending',
      instruction: nextInstruction,
    })
    expect(backend.projects.get(PROJECT_ID)?.approved_version_id).toBe(approvedVersion?.id)
    expect(backend.projects.get(PROJECT_ID)?.status).toBe('in_progress')
    await expect(builderFrame.getByRole('button', { name: 'Track order', exact: true })).toBeVisible()
    await expect(builderFrame.getByRole('button', { name: 'Dashboard', exact: true })).toBeVisible()
    await expect(builderFrame.locator('[data-nav="tracking"]')).toBeVisible()
    await builderFrame.getByRole('button', { name: 'Track order', exact: true }).click()
    await expect(builderFrame.locator('[data-view="tracking"]')).toBeVisible()
    await expect(builderFrame.locator('[data-view="tracking"]')).toContainText('Wool blend coat')

    const versionsAfter = page.locator('section[aria-labelledby="builder-versions-heading"]')
    await expect(versionsAfter.locator('li')).toHaveCount(5)
    await expect(versionsAfter.getByText('Approved', { exact: true })).toHaveCount(1)

    await assertNoHorizontalOverflow(page, 'builder after continuing development')
    expect(issues.consoleErrors, 'console/page errors').toEqual([])
    expect(issues.failedRequests, 'failed same-origin requests').toEqual([])
  })

  test('handles generation failures, retries, validation and usage limits', async ({ page }) => {
    test.setTimeout(120_000)
    const backend = createBackend()
    const issues = trackPageErrors(page)
    await installMockBackend(page, backend)
    await seedBrowser(page, backend)

    await page.goto('/portal/builder?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { name: 'What would you like to build?' })).toBeVisible()
    await page.locator('#builder-start-idea').fill('An online clothing store with a cart and demo login.')
    await page.getByRole('button', { name: 'Start building' }).click()
    await expect(page).toHaveURL(/\/portal\/builder\?.*idea=/)
    const createButton = page.getByRole('button', { name: 'Create preview' })
    await expect(createButton).toBeVisible()

    backend.failNextGenerate = {
      status: 503,
      code: 'generation_failed',
      error: 'The preview service is temporarily unavailable.',
    }
    await createButton.click()
    const failedAlert = page
      .locator('[role="alert"]')
      .filter({ hasText: 'The prototype could not be generated. Please try again.' })
    await expect(failedAlert).toBeVisible()
    expect(backend.projects.size).toBe(0)
    await failedAlert.getByRole('button', { name: 'Try again' }).click()

    await expect(page.getByRole('heading', { name: 'Preview v1' })).toBeVisible()
    expect(backend.versions).toHaveLength(1)
    expect(backend.projects.size).toBe(1)
    const frame = previewFrame(page)
    await expect(frame.getByRole('button', { name: 'Shop', exact: true })).toBeVisible()

    // Empty instructions are rejected locally without a network request.
    await page.getByRole('button', { name: 'Generate updated preview' }).click()
    await expect(page.getByText('Describe the change you want before generating a new version.').first()).toBeVisible()
    expect(backend.builderRequests).toHaveLength(2)

    backend.failNextGenerate = {
      status: 429,
      code: 'rate_limited',
      error: 'Preview generation limit reached.',
    }
    await page.locator('#builder-instruction').fill('Add a wishlist counter to the shop.')
    await page.getByRole('button', { name: 'Generate updated preview' }).click()
    const limitAlert = page
      .locator('[role="alert"]')
      .filter({ hasText: 'You reached the preview generation limit for now.' })
    await expect(limitAlert).toBeVisible()
    expect(backend.versions).toHaveLength(1)

    await limitAlert.getByRole('button', { name: 'Try again' }).click()
    await expect(page.getByRole('heading', { name: 'Preview v2' })).toBeVisible()
    expect(backend.versions).toHaveLength(2)
    expect(backend.builderRequests).toHaveLength(4)
    await assertNoHorizontalOverflow(page, 'portal builder error states')
    expect(issues.consoleErrors, 'console/page errors').toEqual([])
    expect(issues.failedRequests, 'failed same-origin requests').toEqual([])
  })

  test('asks anonymous home visitors to sign in before creating a preview', async ({ page }) => {
    test.setTimeout(90_000)
    const backend = createBackend()
    const issues = trackPageErrors(page)
    await installMockBackend(page, backend)
    await seedBrowser(page, backend, { signedIn: false })

    await page.goto('/?lang=en', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main').first()).toBeVisible()
    await page.locator('#idea-input').fill('I want to create an online clothing store.')
    await page.waitForTimeout(3400)
    await page.getByRole('button', { name: 'Open the gate' }).click()

    await expect(
      page.getByRole('heading', { name: 'Sign in to generate your live prototype' }),
    ).toBeVisible()
    const signInLink = page.getByRole('link', { name: 'Sign in to create preview' })
    await expect(signInLink).toHaveAttribute('href', '/portal/login')
    expect(backend.projects.size).toBe(0)
    await signInLink.click()
    await expect(page).toHaveURL(/\/portal\/login$/)
    await expect(page.getByRole('heading', { name: 'Your project space' })).toBeVisible()

    expect(issues.consoleErrors, 'console/page errors').toEqual([])
    expect(issues.failedRequests, 'failed same-origin requests').toEqual([])
  })
})

test.describe('project builder Arabic mobile', () => {
  test.skip(
    () => test.info().project.name !== 'mobile-ar',
    'The Arabic mobile builder check runs on the mobile-ar project.',
  )

  test('builds and interacts with an RTL prototype on mobile', async ({ page }) => {
    test.setTimeout(120_000)
    const backend = createBackend()
    const issues = trackPageErrors(page)
    await installMockBackend(page, backend)
    await seedBrowser(page, backend)

    await page.goto('/portal/builder?lang=ar', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/portal\/builder\?lang=ar/)
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl')
    await expect(page.getByRole('heading', { name: 'ما الذي تريد بناءه؟' })).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Arabic builder start')

    await page.locator('#builder-start-idea').fill('أريد إنشاء متجر ملابس إلكتروني اسمه أورورا.')
    await page.getByRole('button', { name: 'ابدأ البناء' }).click()
    const createButton = page.getByRole('button', { name: 'إنشاء المعاينة' })
    await expect(createButton).toBeVisible()
    await assertNoHorizontalOverflow(page, 'Arabic builder idea')
    await createButton.click()

    await expect(page.getByRole('heading', { name: 'المعاينة v1' })).toBeVisible()
    const frame = previewFrame(page)
    await expect(frame.getByRole('button', { name: 'المتجر', exact: true })).toBeVisible()
    await expect(frame.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(frame.locator('.app')).toContainText('أورورا')
    await expect(frame.locator('.app')).toContainText('أناقة تُشبهك.')

    await frame.getByRole('button', { name: 'المتجر', exact: true }).click()
    await expect(frame.locator('[data-view="shop"]')).toBeVisible()
    await frame.locator('[data-view="shop"] [data-add="0"]').click()
    await expect(frame.locator('#cart-count')).toHaveText('1')
    await frame.locator('[data-nav="cart"]').click()
    await expect(frame.locator('[data-view="cart"]')).toBeVisible()
    await expect(frame.locator('#cart-list')).toContainText('فستان أوريليا الكتاني')

    await frame.locator('[data-nav="account"]').click()
    await expect(frame.locator('[data-view="account"]')).toBeVisible()
    await frame.locator('#login-submit').click()
    await expect(frame.locator('#account-welcome')).toHaveText('مرحبًا بعودتك، أليكس')

    await page.getByRole('button', { name: 'الجوال' }).click()
    await expect(page.getByRole('button', { name: 'الجوال' })).toHaveAttribute('aria-pressed', 'true')
    await assertNoHorizontalOverflow(page, 'Arabic builder with preview')
    expect(issues.consoleErrors, 'console/page errors').toEqual([])
    expect(issues.failedRequests, 'failed same-origin requests').toEqual([])
  })
})
