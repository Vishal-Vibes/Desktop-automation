export type Task = { id: number | string; title: string; due: string; priority: 'High' | 'Medium' | 'Low'; reminder: string; done: boolean }
const d = (off: number) => { const x = new Date(); x.setDate(x.getDate() + off); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
export const today = d(0)
export const initialTasks: Task[] = []
export type Email = { id: number; from: string; role: string; subject: string; preview: string; time: string; cat: 'Important' | 'Students' | 'Administration' | 'Meetings'; unread?: boolean; body: string[]; summary: string[] }
export const emails: Email[] = []
export const drafts: Record<string, string> = {}
export type Doc = { id: number; name: string; type: 'PDF' | 'DOCX'; size: string; pages: number; date: string }
export const docs: Doc[] = []
export const docQA: { q: string; a: string; refs: string[] }[] = []
export const chatHistory: { id: number; title: string; when: string }[] = []
export const cannedReplies: Record<string, string> = {}
export type Profile = { name: string; designation: string; department: string; employeeId: string; email: string; phone: string; office: string; bio: string }
export const initialProfile: Profile = { name: 'Faculty Member', designation: 'Faculty', department: '', employeeId: '', email: '', phone: '', office: '', bio: '' }
export const initials = (n: string) => n.replace(/^(Dr|Prof|Mr|Ms|Mrs)\.\s+/i, '').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')
export const greetName = (n: string) => { const w = n.trim().split(/\s+/); return /^(Dr|Prof|Mr|Ms|Mrs)\.?$/i.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0] || 'there' }
