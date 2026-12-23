import { api } from '@/services/api'
import { ENDPOINTS } from '@/services/endpoints'
import type { Capability, Role, SessionUser } from '@/store/authStore'

/** An account as the administrator's user list reports it */
export interface ManagedUser {
  id: number
  username: string
  full_name: string
  organisation: string
  email: string
  role: Role
  role_label: string
  is_active: boolean
  can_export: boolean
  can_use_chatbot: boolean
  permissions: Record<Capability, boolean>
  must_change_password: boolean
  password_changed_at: string | null
  date_joined: string
  last_login: string | null
  created_by: string | null
  is_self: boolean
}

export interface UserFields {
  username?: string
  full_name?: string
  organisation?: string
  email?: string
  role?: Role
  can_export?: boolean
  can_use_chatbot?: boolean
  is_active?: boolean
}

export interface PasswordResult {
  user: ManagedUser
  /** Present only when the server generated the password; shown once */
  temporary_password: string | null
}

export async function listUsers() {
  const { data } = await api.get<{ users: ManagedUser[] }>(ENDPOINTS.AUTH.USERS)
  return data.users
}

export async function createUser(fields: UserFields & { username: string; password?: string }) {
  const { data } = await api.post<PasswordResult>(ENDPOINTS.AUTH.USERS, fields)
  return data
}

export async function updateUser(id: number, fields: UserFields) {
  const { data } = await api.patch<{ user: ManagedUser }>(ENDPOINTS.AUTH.user(id), fields)
  return data.user
}

export async function resetUserPassword(id: number, password?: string) {
  const { data } = await api.post<PasswordResult>(ENDPOINTS.AUTH.resetPassword(id), password ? { password } : {})
  return data
}

export async function changeOwnPassword(current_password: string, new_password: string) {
  const { data } = await api.post<{ user: SessionUser }>(ENDPOINTS.AUTH.PASSWORD, { current_password, new_password })
  return data.user
}

export const ROLE_LABEL: Record<Role, string> = { admin: 'Administrator', viewer: 'Ministry Viewer' }

/** What each capability means, in the words the interface uses */
export const CAPABILITY_COPY: Record<Capability, { label: string; detail: string }> = {
  view_analytics: { label: 'Analytics dashboard', detail: 'Overview, AQI analytics, pollutants, health & exposure, map' },
  export_data: { label: 'Data export', detail: 'Download filtered daily records as CSV' },
  use_chatbot: { label: 'AirBot assistant', detail: 'Ask questions about the monitoring data' },
  manage_users: { label: 'User management', detail: 'Create accounts, set access levels, reset passwords' },
  admin_site: { label: 'Data administration', detail: 'Datasets, stations and records (Django admin)' },
}

export const CAPABILITY_ORDER: Capability[] = ['view_analytics', 'export_data', 'use_chatbot', 'manage_users', 'admin_site']

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export function fmtDay(iso: string | null | undefined) {
  return iso ? dateFormat.format(new Date(iso)) : '—'
}

export function fmtMoment(iso: string | null | undefined) {
  return iso ? dateTimeFormat.format(new Date(iso)) : '—'
}

export const PASSWORD_RULES = 'At least 10 characters, not a common password, not entirely numbers, and not similar to the username.'
