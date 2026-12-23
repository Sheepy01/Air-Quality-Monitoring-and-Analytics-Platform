import axios from 'axios'
import { APP_CONFIG } from '@/app/config'
import { ENDPOINTS } from './endpoints'
import type { ChatErrorKind, ChatResponse } from '@/components/types/chat'

// Separate from the shared `api` instance on purpose: that one logs the user
// out on any 401, and it attaches the JWT, which DRF rejects when expired even
// on this public endpoint.
const chatClient = axios.create({
  baseURL: APP_CONFIG.apiUrl,
  timeout: 20000,
  withCredentials: true, // sends the Django session cookie (conversation memory)
  headers: {
    'Content-Type': 'application/json',
  },
})

export class ChatApiError extends Error {
  kind: ChatErrorKind

  constructor(kind: ChatErrorKind) {
    super(`Chat request failed: ${kind}`)
    this.name = 'ChatApiError'
    this.kind = kind
  }
}

export async function sendChatMessage(message: string): Promise<ChatResponse> {
  try {
    const { data } = await chatClient.post<ChatResponse>(ENDPOINTS.CHAT.MESSAGE, { message })
    if (typeof data?.reply !== 'string') {
      throw new ChatApiError('server')
    }
    return data
  } catch (error) {
    if (error instanceof ChatApiError) throw error
    if (axios.isAxiosError(error) && error.response) {
      throw new ChatApiError(error.response.status === 429 ? 'rate_limit' : 'server')
    }
    // No response at all: backend down, CORS failure or timeout
    throw new ChatApiError('network')
  }
}
