import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAnonToken } from '../_shared/auth.ts'
import { logEdgeError } from '../_shared/edge-error-log.ts'
import { scheduleOwnerNotification } from '../_shared/notify-owner.ts'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_BODY_BYTES = MAX_FILE_BYTES + 64 * 1024
const ALLOWED_FILE_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  zip: 'application/zip',
}
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PREVIEW_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const PROJECT_TYPES = new Set([
  'websites',
  'web-apps',
  'mobile-apps',
  'ecommerce',
  'ui-ux',
  'maintenance',
])
const SCOPE_MODULES = new Set([
  'landing',
  'contentPages',
  'dashboard',
  'catalogue',
  'bookingFlow',
  'contentManagement',
  'userAccounts',
  'reports',
])
const PROJECT_FEATURES = new Set([
  'accounts',
  'adminPanel',
  'payments',
  'bookings',
  'multiLanguage',
  'notifications',
  'analytics',
  'apiIntegrations',
  'search',
  'contentManagement',
])
const FRONTEND_STACKS = new Set(['', 'React', 'Next.js', 'Vue'])
const BACKEND_STACKS = new Set(['', 'Node.js', 'Laravel'])
const DATABASE_STACKS = new Set(['', 'Supabase', 'Firebase', 'PostgreSQL'])
const MOBILE_STACKS = new Set(['', 'Flutter', 'React Native'])
const USER_COUNTS = new Set(['small', 'medium', 'large', 'unknown'])
const PROJECT_STAGES = new Set(['new', 'existing'])
const CONTACT_TIMES = new Set(['anytime', 'morning', 'afternoon', 'evening'])

type RequestFields = {
  name: string
  email: string
  whatsapp: string
  telegram: string
  service: string
  features: string[]
  scope: Record<string, unknown>
  techChoice: Record<string, unknown>
  timeline: Record<string, unknown>
  details: Record<string, unknown>
  idea: string
  consultation: boolean
  budget: string
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
  })
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin)
  }
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers,
  })
}

function sanitize(value: string): string {
  return Array.from(value.normalize('NFKC'))
    .filter((character) => {
      const codePoint = character.codePointAt(0) ?? 0
      return !(
        codePoint <= 8 ||
        codePoint === 11 ||
        codePoint === 12 ||
        (codePoint >= 14 && codePoint <= 31) ||
        codePoint === 127
      )
    })
    .join('')
    .trim()
}

function characterLength(value: string): number {
  return Array.from(value).length
}

function readText(form: FormData, key: string, maximum: number): string | null {
  const value = form.get(key)
  if (typeof value !== 'string') {
    return null
  }
  const sanitized = sanitize(value)
  return characterLength(sanitized) <= maximum ? sanitized : null
}

function readJsonRecord(
  form: FormData,
  key: string,
  maximum: number,
): Record<string, unknown> | null {
  const raw = readText(form, key, maximum)
  if (raw === null) return null

  try {
    const value: unknown = JSON.parse(raw)
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return null
    }
    return value as Record<string, unknown>
  } catch {
    return null
  }
}

function readAllowedList(
  value: unknown,
  allowed: Set<string>,
  maximum: number,
): string[] | null {
  if (
    !Array.isArray(value) ||
    value.length > maximum ||
    !value.every((item) => typeof item === 'string' && allowed.has(item))
  ) {
    return null
  }
  return [...new Set(value)]
}

function readAllowedValue(value: unknown, allowed: Set<string>): string | null {
  return typeof value === 'string' && allowed.has(value) ? value : null
}

function isValidReference(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function isValidFileSignature(extension: string, bytes: Uint8Array): boolean {
  if (extension === 'pdf') {
    return new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-'
  }
  if (extension === 'png') {
    return [137, 80, 78, 71, 13, 10, 26, 10].every(
      (byte, index) => bytes[index] === byte,
    )
  }
  if (extension === 'jpg' || extension === 'jpeg') {
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  }
  if (extension === 'webp') {
    return new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
      new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  }
  return extension === 'zip' && bytes[0] === 80 && bytes[1] === 75 &&
    bytes[2] === 3 && bytes[3] === 4
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function createFormTicket(secret: string): Promise<string> {
  const issuedAt = Date.now()
  const nonce = crypto.randomUUID()
  const payload = `${issuedAt}.${nonce}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payload),
  )
  return `${payload}.${bytesToHex(new Uint8Array(signature))}`
}

async function verifyFormTicket(ticket: string, secret: string): Promise<boolean> {
  const [issuedAtValue, nonce, signatureHex, ...extra] = ticket.split('.')
  const issuedAt = Number(issuedAtValue)
  if (
    extra.length > 0 ||
    !Number.isSafeInteger(issuedAt) ||
    !nonce ||
    !/^[a-f0-9]{64}$/.test(signatureHex ?? '') ||
    Date.now() - issuedAt < 3000 ||
    Date.now() - issuedAt > 30 * 60 * 1000
  ) {
    return false
  }

  const signature = new Uint8Array(
    (signatureHex.match(/.{2}/g) ?? []).map((byte) => Number.parseInt(byte, 16)),
  )
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  )
  return crypto.subtle.verify(
    'HMAC',
    key,
    signature,
    new TextEncoder().encode(`${issuedAt}.${nonce}`),
  )
}


function readFields(form: FormData): RequestFields | null {
  const name = readText(form, 'name', 120)
  const email = readText(form, 'email', 254)
  const whatsapp = readText(form, 'whatsapp', 40)
  const telegram = readText(form, 'telegram', 40)
  const service = readText(form, 'service', 80)
  const rawFeatures = readText(form, 'features', 2000)
  const scope = readJsonRecord(form, 'scope', 16000)
  const techChoice = readJsonRecord(form, 'tech_choice', 4000)
  const timeline = readJsonRecord(form, 'timeline', 2000)
  const details = readJsonRecord(form, 'details', 20000)
  const consultation = readText(form, 'consultation', 10) === 'true'
  const budget = readText(form, 'budget', 40) ?? ''

  if (
    name === null || characterLength(name) < 2 ||
    email === null || whatsapp === null || telegram === null ||
    service === null || !PROJECT_TYPES.has(service) ||
    rawFeatures === null || scope === null || techChoice === null ||
    timeline === null || details === null ||
    (!email && !whatsapp && !telegram) ||
    (email !== '' && !EMAIL_PATTERN.test(email))
  ) {
    return null
  }

  let features: unknown
  try {
    features = JSON.parse(rawFeatures)
  } catch {
    return null
  }
  if (
    !Array.isArray(features) || features.length > 12 ||
    !features.every((feature) => typeof feature === 'string' && PROJECT_FEATURES.has(feature))
  ) {
    return null
  }

  const pages = readAllowedList(scope.pages, SCOPE_MODULES, 12)
  const scopedFeatures = readAllowedList(scope.features, PROJECT_FEATURES, 12)
  const expectedUsers = readAllowedValue(scope.expectedUsers, USER_COUNTS)
  const projectStage = readAllowedValue(scope.projectStage, PROJECT_STAGES)
  if (
    pages === null || scopedFeatures === null ||
    pages.length + scopedFeatures.length === 0 ||
    expectedUsers === null || projectStage === null ||
    JSON.stringify([...new Set(features.map((feature: string) => sanitize(feature)))]) !==
      JSON.stringify(scopedFeatures)
  ) {
    return null
  }

  const technologyMode = readAllowedValue(
    techChoice.mode,
    new Set(['recommend', 'specified']),
  )
  const frontend = readAllowedValue(techChoice.frontend, FRONTEND_STACKS)
  const backend = readAllowedValue(techChoice.backend, BACKEND_STACKS)
  const database = readAllowedValue(techChoice.database, DATABASE_STACKS)
  const mobile = readAllowedValue(techChoice.mobile, MOBILE_STACKS)
  if (
    technologyMode === null || frontend === null || backend === null ||
    database === null || mobile === null ||
    (technologyMode === 'specified' &&
      (!frontend || !backend || !database ||
        (service === 'mobile-apps' && !mobile)))
  ) {
    return null
  }

  const targetDate = typeof timeline.targetDate === 'string'
    ? sanitize(timeline.targetDate)
    : null
  const flexibility = readAllowedValue(timeline.flexibility, new Set(['flexible', 'fixed']))
  const deliveryPlan = readAllowedValue(timeline.deliveryPlan, new Set(['mvp', 'full']))
  const targetDateValue = targetDate ? new Date(`${targetDate}T00:00:00.000Z`) : null
  if (
    targetDate === null || (targetDate !== '' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ||
        !targetDateValue || Number.isNaN(targetDateValue.valueOf()) ||
        targetDateValue.toISOString().slice(0, 10) !== targetDate)) ||
    flexibility === null || deliveryPlan === null ||
    (flexibility === 'fixed' && !targetDate)
  ) {
    return null
  }

  const projectName = typeof details.projectName === 'string' ? sanitize(details.projectName) : ''
  const businessType = typeof details.businessType === 'string' ? sanitize(details.businessType) : ''
  const description = typeof details.description === 'string'
    ? sanitize(details.description)
    : ''
  const rawReferences = details.references
  const preferredContactTime = readAllowedValue(details.preferredContactTime, CONTACT_TIMES)
  const previewIdRaw = typeof details.previewId === 'string'
    ? sanitize(details.previewId)
    : ''
  const previewId = previewIdRaw === '' || PREVIEW_ID_PATTERN.test(previewIdRaw)
    ? previewIdRaw
    : null
  if (
    characterLength(description) < 10 || characterLength(description) > 5000 ||
    previewId === null ||
    !Array.isArray(rawReferences) || rawReferences.length > 5 ||
    !rawReferences.every((reference) =>
      typeof reference === 'string' &&
      characterLength(sanitize(reference)) <= 300 &&
      isValidReference(sanitize(reference))
    ) ||
    preferredContactTime === null
  ) {
    return null
  }

  return {
    name,
    email,
    whatsapp,
    telegram,
    service,
    features: scopedFeatures,
    scope: { pages, features: scopedFeatures, expectedUsers, projectStage },
    techChoice: { mode: technologyMode, frontend, backend, database, mobile },
    timeline: { targetDate, flexibility, deliveryPlan },
    details: {
      projectName,
      businessType,
      description,
      references: rawReferences.map((reference) => sanitize(reference as string)),
      preferredContactTime,
      budget: budget === 'unspecified' ? '' : budget,
      previewId,
    },
    idea: description.slice(0, 2000),
    consultation,
    budget,
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const configuredOrigins = Deno.env.get('ALLOWED_ORIGINS')
  if (!configuredOrigins?.trim()) {
    console.error('The ALLOWED_ORIGINS Edge Function secret is missing.')
    await logEdgeError('submit-project-request', 'unavailable:allowed_origins_missing', request.headers.get('user-agent') ?? '')
    return jsonResponse(
      { error: 'Request service is unavailable.', code: 'unavailable' },
      503,
      null,
    )
  }
  const allowedOrigins = new Set(
    configuredOrigins
      .split(',')
      .map((allowedOrigin) => allowedOrigin.trim())
      .filter(Boolean),
  )
  if (origin && !allowedOrigins.has(origin)) {
    await logEdgeError('submit-project-request', 'origin_not_allowed', request.headers.get('user-agent') ?? '')
    return jsonResponse({ error: 'Origin is not allowed.', code: 'origin_not_allowed' }, 403, null)
  }
  const responseOrigin = origin && allowedOrigins.has(origin) ? origin : null

  if (request.method === 'OPTIONS') {
    return jsonResponse({}, 204, responseOrigin)
  }
  if (request.method === 'GET') {
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
    if (!turnstileSecret) {
      await logEdgeError('submit-project-request', 'unavailable:turnstile_not_configured', request.headers.get('user-agent') ?? '')
      return jsonResponse({ error: 'Request verification is unavailable.' }, 503, responseOrigin)
    }
    return jsonResponse(
      { formTicket: await createFormTicket(turnstileSecret) },
      200,
      responseOrigin,
    )
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.', code: 'invalid_input' }, 405, responseOrigin)
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ error: 'Request is too large.', code: 'invalid_input' }, 413, responseOrigin)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error('Required Supabase Edge Function environment is missing.')
    await logEdgeError('submit-project-request', 'unavailable:secrets_missing', request.headers.get('user-agent') ?? '')
    return jsonResponse(
      { error: 'Request service is unavailable.', code: 'unavailable' },
      503,
      responseOrigin,
    )
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const authorization = request.headers.get('authorization') ?? ''
  const bearerToken = authorization.replace(/^Bearer\s+/i, '').trim()
  let userId: string | null = null
  if (bearerToken && !isAnonToken(bearerToken, anonKey)) {
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const { data, error } = await userClient.auth.getUser(bearerToken)
    if (!error && data.user) {
      userId = data.user.id
    }
    // If verification fails, continue as anonymous (public form protected by Turnstile + rate limit).
  }

  const sourceIp = request.headers.get('cf-connecting-ip') ??
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',').pop()?.trim()
  if (!sourceIp) {
    console.error('Request rate limiting requires a trusted client IP header.')
    await logEdgeError('submit-project-request', 'unavailable:missing_client_ip', request.headers.get('user-agent') ?? '')
    return jsonResponse(
      { error: 'Request service is unavailable.', code: 'unavailable' },
      503,
      responseOrigin,
    )
  }
  const ipHashBytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(sourceIp),
  )
  const ipHash = Array.from(new Uint8Array(ipHashBytes), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
  const { data: allowed, error: rateLimitError } = await serviceClient.rpc(
    'consume_project_request_rate_limit',
    { _ip_hash: ipHash },
  )
  if (rateLimitError) {
    console.error('Project request rate-limit check failed:', rateLimitError.code)
    await logEdgeError('submit-project-request', `unavailable:rate_limit_check:${rateLimitError.code ?? 'unknown'}`, request.headers.get('user-agent') ?? '')
    return jsonResponse(
      { error: 'Request service is unavailable.', code: 'unavailable' },
      503,
      responseOrigin,
    )
  }
  if (!allowed) {
    return jsonResponse(
      { error: 'Too many requests. Please try again later.', code: 'rate_limited' },
      429,
      responseOrigin,
    )
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return jsonResponse(
      { error: 'Expected a multipart form submission.', code: 'invalid_input' },
      400,
      responseOrigin,
    )
  }

  const honeypot = readText(form, 'companyWebsite', 120)
  if (honeypot === null) {
    return jsonResponse({ error: 'Invalid request fields.', code: 'invalid_input' }, 400, responseOrigin)
  }
  if (honeypot !== '') {
    return jsonResponse(
      { reference: `ARCO-${crypto.randomUUID().slice(0, 8).toUpperCase()}` },
      200,
      responseOrigin,
    )
  }

  const termsVersion = readText(form, 'termsVersion', 40)
  const consentAtRaw = readText(form, 'consentAt', 40)
  const consentAt =
    consentAtRaw && !Number.isNaN(Date.parse(consentAtRaw))
      ? new Date(consentAtRaw).toISOString()
      : null
  if (!termsVersion || !consentAt) {
    return jsonResponse({ error: 'Consent is required before submitting.', code: 'invalid_input' }, 400, responseOrigin)
  }

  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const formTicket = readText(form, 'formTicket', 200)
  const turnstileToken = readText(form, 'turnstileToken', 4096)
  if (
    !turnstileSecret ||
    !formTicket ||
    !await verifyFormTicket(formTicket, turnstileSecret) ||
    !turnstileToken
  ) {
    return jsonResponse(
      { error: 'Please complete verification and try again.', code: 'turnstile_failed' },
      400,
      responseOrigin,
    )
  }
  try {
    const verificationBody = new URLSearchParams({
      secret: turnstileSecret,
      response: turnstileToken,
      remoteip: sourceIp,
    })
    const verificationResponse = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      { method: 'POST', body: verificationBody },
    )
    const verification = await verificationResponse.json() as { success?: boolean }
    if (!verificationResponse.ok || verification.success !== true) {
      return jsonResponse(
        { error: 'Please complete verification and try again.', code: 'turnstile_failed' },
        400,
        responseOrigin,
      )
    }
  } catch {
    await logEdgeError('submit-project-request', 'unavailable:turnstile_verification', request.headers.get('user-agent') ?? '')
    return jsonResponse(
      { error: 'Request verification is temporarily unavailable.', code: 'unavailable' },
      503,
      responseOrigin,
    )
  }

  const fields = readFields(form)
  if (!fields) {
    return jsonResponse(
      { error: 'Please check the request details and try again.', code: 'invalid_input' },
      400,
      responseOrigin,
    )
  }

  let rateLimitEmailHash: string | null = null
  if (fields.email) {
    const emailDigest = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`email:${fields.email.toLowerCase()}`),
    )
    rateLimitEmailHash = bytesToHex(new Uint8Array(emailDigest))
    const { data: emailAllowed, error: emailRateLimitError } = await serviceClient.rpc(
      'consume_project_request_rate_limit',
      { _ip_hash: rateLimitEmailHash },
    )
    if (emailRateLimitError) {
      console.error('Project request email rate-limit check failed:', emailRateLimitError.code)
      return jsonResponse({ error: 'Request service is unavailable.', code: 'unavailable' }, 503, responseOrigin)
    }
    if (!emailAllowed) {
      return jsonResponse(
        { error: 'Too many requests. Please try again later.', code: 'rate_limited' },
        429,
        responseOrigin,
      )
    }
  }

  const uploadedFile = form.get('file')
  let attachmentPath: string | null = null
  if (uploadedFile instanceof File && uploadedFile.size > 0) {
    if (uploadedFile.size > MAX_FILE_BYTES) {
      return jsonResponse(
        { error: 'The attachment exceeds the 10 MB limit.' },
        400,
        responseOrigin,
      )
    }
    const extension = uploadedFile.name.split('.').pop()?.toLowerCase() ?? ''
    const contentType = ALLOWED_FILE_TYPES[extension]
    const matchingMime =
      uploadedFile.type === contentType ||
      (extension === 'zip' && uploadedFile.type === 'application/x-zip-compressed')
    if (!contentType || !matchingMime) {
      return jsonResponse(
        { error: 'This attachment type is not accepted.' },
        400,
        responseOrigin,
      )
    }
    const fileBytes = new Uint8Array(await uploadedFile.arrayBuffer())
    if (!isValidFileSignature(extension, fileBytes)) {
      return jsonResponse(
        { error: 'The attachment content does not match its file type.' },
        400,
        responseOrigin,
      )
    }

    const requestId = crypto.randomUUID()
    attachmentPath = `${userId ?? 'inbox'}/${requestId}.${extension}`
    const { error: uploadError } = await serviceClient.storage
      .from('project-files')
      .upload(attachmentPath, fileBytes, { contentType, upsert: false })
    if (uploadError) {
      console.error('Project request attachment upload failed:', uploadError.message)
      return jsonResponse(
        { error: 'The attachment could not be saved.', code: 'unavailable' },
        500,
        responseOrigin,
      )
    }

    const { error: insertError } = await serviceClient
      .from('project_requests')
      .insert({
        id: requestId,
        user_id: userId,
        name: fields.name,
        email: fields.email || null,
        phone: null,
        whatsapp: fields.whatsapp || null,
        telegram: fields.telegram || null,
        service: fields.service,
        features: fields.features,
        scope: fields.scope,
        tech_choice: fields.techChoice,
        timeline: fields.timeline,
        budget: fields.budget || null,
        idea: fields.idea,
        rate_limit_email_hash: rateLimitEmailHash,
        rate_limit_ip_hash: ipHash,
        details: fields.details,
        attachment_path: attachmentPath,
        terms_version: termsVersion,
        consent_at: consentAt,
        consultation: fields.consultation,
        message: fields.idea,
      })
    if (insertError) {
      const { error: cleanupError } = await serviceClient.storage
        .from('project-files')
        .remove([attachmentPath])
      if (cleanupError) {
        console.error('Failed to remove an orphaned request attachment:', cleanupError.message)
      }
      console.error('Project request insert failed:', insertError.code)
      return jsonResponse(
        { error: 'The project request could not be saved.' },
        500,
        responseOrigin,
      )
    }

    const reference = `ARCO-${requestId.slice(0, 8).toUpperCase()}`
    scheduleOwnerNotification(supabaseUrl, serviceRoleKey, {
      reference,
      projectType: fields.service,
      summary: fields.idea.slice(0, 240),
      name: fields.name,
      contact: fields.email || fields.whatsapp || fields.telegram || undefined,
      contactEmail: fields.email || undefined,
    })
    return jsonResponse({
      reference,
    }, 200, responseOrigin)
  }

  const requestId = crypto.randomUUID()
  const { error: insertError } = await serviceClient
    .from('project_requests')
    .insert({
      id: requestId,
      user_id: userId,
      name: fields.name,
      email: fields.email || null,
      phone: null,
      whatsapp: fields.whatsapp || null,
      telegram: fields.telegram || null,
      service: fields.service,
      features: fields.features,
      scope: fields.scope,
      tech_choice: fields.techChoice,
      timeline: fields.timeline,
      idea: fields.idea,
      rate_limit_email_hash: rateLimitEmailHash,
      rate_limit_ip_hash: ipHash,
      details: fields.details,
      attachment_path: null,
      terms_version: termsVersion,
      consent_at: consentAt,
      message: fields.idea,
    })
  if (insertError) {
    console.error('Project request insert failed:', insertError.code)
    return jsonResponse(
      { error: 'The project request could not be saved.' },
      500,
      responseOrigin,
    )
  }
  const reference = `ARCO-${requestId.slice(0, 8).toUpperCase()}`
  scheduleOwnerNotification(supabaseUrl, serviceRoleKey, {
    reference,
    projectType: fields.service,
    summary: fields.idea.slice(0, 240),
    name: fields.name,
    contact: fields.email || fields.whatsapp || fields.telegram || undefined,
    contactEmail: fields.email || undefined,
  })
  return jsonResponse(
    { reference },
    200,
    responseOrigin,
  )
})
