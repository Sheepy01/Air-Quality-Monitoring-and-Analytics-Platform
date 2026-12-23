export type ChatRole = 'user' | 'bot'

export interface ChatMessage {
  id: string
  role: ChatRole
  text: string
  data?: Record<string, number>
  status?: 'error' // bot error bubble
  retryOf?: string // id of the user message to resend
  createdAt: number
}

export interface ChatResponse {
  reply: string
  data?: Record<string, number>
}

export type ChatErrorKind = 'network' | 'rate_limit' | 'server' | 'forbidden' | 'expired'
