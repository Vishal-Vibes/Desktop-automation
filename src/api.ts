let apiToken: string | null = null
export const setApiToken = (token: string | null) => { apiToken = token }

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '')

export type ApiTask = {
  id: string
  title: string
  description: string
  due_at: string | null
  priority: 'low' | 'medium' | 'high'
  status: 'open' | 'in_progress' | 'completed' | 'cancelled'
  source_email_id: string | null
  extraction_evidence: string
}
export type ApiEmail = {
  id: string
  sender: string
  subject: string
  received_at: string | null
  snippet: string
  body_text: string
  category: string
  priority: string
  summary: string | null
  analysis_status: string
}
export type TaskSuggestion = {
  id: string
  title: string
  description: string
  due_at: string | null
  priority: 'low' | 'medium' | 'high'
  evidence: string
  status: string
}
type Envelope<T> = { success: boolean; data: T }

async function request<T>(path: string, init: RequestInit = {}, requiresAuth = true): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...(typeof FormData !== 'undefined' && init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(requiresAuth && apiToken ? { Authorization: `Bearer ${apiToken}` } : {}), ...(init.headers || {}) },
    })
  } catch {
    throw new Error('Cannot reach the local assistant service. Start the backend at 127.0.0.1:8000 and retry.')
  }
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 401 && requiresAuth && apiToken) {
      apiToken = null
      window.dispatchEvent(new Event('assistant:unauthorized'))
    }
    const detail = typeof payload.detail === 'string' ? payload.detail : 'The request failed.'
    throw new Error(detail)
  }
  return (payload as Envelope<T>).data
}


export const authStatus = () => request<{ configured: boolean; mode: string }>('/auth/status', {}, false)
export const authSetup = (password: string) =>
  request<{ access_token: string; token_type: string; expires_at: string }>('/auth/setup', { method: 'POST', body: JSON.stringify({ password }) }, false)
export const authLogin = (password: string) =>
  request<{ access_token: string; token_type: string; expires_at: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ password }) }, false)
export const authLogout = () =>
  request<{ signed_out: boolean }>('/auth/logout', { method: 'POST' })

export const getHealth = () => request<{ status: string }>('/health')
export const listTasks = async () => (await request<{ items: ApiTask[] }>('/tasks')).items
export const createTask = (task: { title: string; due_at: string | null; priority: ApiTask['priority'] }) =>
  request<ApiTask>('/tasks', { method: 'POST', body: JSON.stringify(task) })
export const updateTask = (id: string, patch: Partial<Pick<ApiTask, 'title' | 'due_at' | 'priority' | 'status'>>) =>
  request<ApiTask>(`/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) })
export const listEmails = async () => (await request<{ items: ApiEmail[] }>('/emails')).items
export const getGmailStatus = () => request<{ connected: boolean; credentials_file_present: boolean; warning?: string }>('/integrations/gmail/status')
export const connectGmail = () => request<{ connected: boolean; account: string; scopes: string[] }>('/integrations/gmail/connect', { method: 'POST' })
export const syncGmail = () => request<{ fetched: number; inserted: number; duplicates_skipped: number }>('/integrations/gmail/sync', { method: 'POST' })
export const analyzeEmail = (id: string) => request<{ category: string; priority: string; summary: string; suggested_tasks: TaskSuggestion[] }>(`/emails/${encodeURIComponent(id)}/analyze`, { method: 'POST' })
export const listSuggestions = async (id: string) => (await request<{ items: TaskSuggestion[] }>(`/emails/${encodeURIComponent(id)}/suggestions`)).items
export const acceptSuggestion = (id: string) => request<ApiTask>(`/suggestions/${encodeURIComponent(id)}/accept`, { method: 'POST' })
export const rejectSuggestion = (id: string) => request<{ id: string; status: string }>(`/suggestions/${encodeURIComponent(id)}/reject`, { method: 'POST' })
export const draftReply = (id: string, tone: 'formal' | 'friendly' | 'brief') =>
  request<{ draft: string; sent: false; notice: string }>(`/emails/${encodeURIComponent(id)}/draft`, { method: 'POST', body: JSON.stringify({ tone }) })
export const askAssistant = (message: string) =>
  request<{ answer: string }>('/assistant/chat', { method: 'POST', body: JSON.stringify({ message }) })

export function toUiTask(task: ApiTask) {
  return {
    id: task.id,
    title: task.title,
    due: task.due_at?.slice(0, 10) || '',
    priority: (task.priority.charAt(0).toUpperCase() + task.priority.slice(1)) as 'High' | 'Medium' | 'Low',
    reminder: 'None',
    done: task.status === 'completed' || task.status === 'cancelled',
  }
}

export type CalendarProposal = {
  id: string
  title: string
  description: string
  start_at: string
  end_at: string
  timezone: string
  status: 'pending_approval' | 'processing' | 'approved' | 'rejected' | 'created' | 'failed'
  provider_event_id: string | null
}
export const listCalendarProposals = async () => (await request<{ items: CalendarProposal[] }>('/calendar/proposals')).items
export const createCalendarProposal = (proposal: { title: string; description: string; start_at: string; end_at: string; timezone: string }) =>
  request<CalendarProposal>('/calendar/proposals', { method: 'POST', body: JSON.stringify(proposal) })
export const approveCalendarProposal = (id: string) =>
  request<{ proposal: CalendarProposal; event_id: string }>(`/calendar/proposals/${encodeURIComponent(id)}/approve`, { method: 'POST' })
export const rejectCalendarProposal = (id: string) =>
  request<{ id: string; status: string }>(`/calendar/proposals/${encodeURIComponent(id)}/reject`, { method: 'POST' })


export type DocumentRecord = {
  id: string
  original_name: string
  extension: 'pdf' | 'docx'
  size_bytes: number
  source_count: number
  created_at: string
}
export type DocumentDetail = DocumentRecord & { preview: { reference: string; text: string }[] }
export const listDocuments = async () => (await request<{ items: DocumentRecord[] }>('/documents')).items
export const getDocument = (id: string) => request<DocumentDetail>(`/documents/${encodeURIComponent(id)}`)
export const uploadDocument = (file: File) => {
  const body = new FormData()
  body.append('file', file)
  return request<DocumentRecord>('/documents/upload', { method: 'POST', body })
}
export const askDocument = (id: string, question: string) =>
  request<{ answer: string; sources: string[] }>(`/documents/${encodeURIComponent(id)}/ask`, { method: 'POST', body: JSON.stringify({ question }) })
export const deleteDocument = (id: string) =>
  request<{ id: string; deleted: boolean }>(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' })
