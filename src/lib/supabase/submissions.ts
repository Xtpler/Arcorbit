import { supabase } from '@/lib/supabase/client'
import type { KnownIdeaCategoryId } from '@/lib/idea-templates'

export async function submitProjectRequest(form: FormData): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ reference: string }>(
    'submit-project-request',
    { body: form },
  )
  if (error) {
    throw error
  }
  if (!data?.reference) {
    throw new Error('Project request response is missing its reference.')
  }
  return data.reference
}

export async function getProjectRequestFormTicket(): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ formTicket: string }>(
    'submit-project-request',
    { method: 'GET' },
  )
  if (error || !data?.formTicket) {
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
    throw error
  }
  if (!data?.reference) {
    throw new Error('Idea submission response is missing its reference.')
  }
  return data.reference
}
