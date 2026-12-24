import { logServiceError } from '@/lib/errors'
import { getFunctionErrorInfo } from '@/lib/functions-error'
import { supabase } from '@/lib/supabase/client'
import type { KnownIdeaCategoryId } from '@/lib/idea-templates'

async function reportInvocationError(route: string, error: unknown): Promise<void> {
  const info = await getFunctionErrorInfo(error)
  await logServiceError(route, info.serverCode ?? info.code, info.status)
}

export async function submitProjectRequest(form: FormData): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ reference: string }>(
    'submit-project-request',
    { body: form },
  )
  if (error) {
    await reportInvocationError('submit-project-request', error)
    throw error
  }
  if (!data?.reference) {
    await logServiceError('submit-project-request', 'reference_missing', 200)
    throw new Error('Project request response is missing its reference.')
  }
  return data.reference
}

export async function getProjectRequestFormTicket(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ formTicket: string }>(
    'submit-project-request',
    { method: 'GET' },
  )
  if (error) {
    await reportInvocationError('submit-project-request', error)
    throw error
  }
  if (!data?.formTicket) {
    await logServiceError('submit-project-request', 'form_ticket_missing', 200)
    throw new Error('Request verification is unavailable.')
  }
  return data.formTicket
}

export async function saveIdeaSubmission(
  idea: string,
  template: KnownIdeaCategoryId | null,
  turnstileToken: string,
  formTicket: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ reference: string }>(
    'save-idea-submission',
    {
      body: {
        idea,
        template,
        turnstileToken,
        formTicket,
        companyWebsite: '',
      },
    },
  )
  if (error) {
    await reportInvocationError('save-idea-submission', error)
    throw error
  }
  if (!data?.reference) {
    await logServiceError('save-idea-submission', 'reference_missing', 200)
    throw new Error('Idea submission response is missing its reference.')
  }
  return data.reference
}
