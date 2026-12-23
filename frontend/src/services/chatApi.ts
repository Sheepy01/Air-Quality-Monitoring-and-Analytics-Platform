import axios from 'axios'
import { api, apiErrorCode } from './api'
import { ENDPOINTS } from './endpoints'
import type { ChatErrorKind, ChatResponse } from '@/components/types/chat'

export class ChatApiError extends Error {
  kind: ChatErrorKind

  constructor(kind: ChatErrorKind) {
    super(`Chat request failed: ${kind}`)
    this.name = 'ChatApiError'
    this.kind = kind
  }
}

/**
 * AirBot is available to signed-in users the administrator has enabled it for.
 * It uses the shared client, so the session cookie and CSRF header go with it
 * and an expired session signs the app out like any other call.
 */
export async function sendChatMessage(message: string): Promise<ChatResponse> {
  try {
    const { data } = await api.post<ChatResponse>(ENDPOINTS.CHAT.MESSAGE, { message }, { timeout: 30000 })
    if (typeof data?.reply !== 'string') {
      throw new ChatApiError('server')
    }
    return data
  } catch (error) {
    if (error instanceof ChatApiError) throw error
    if (axios.isAxiosError(error) && error.response) {
      const status = error.response.status
      if (status === 429) throw new ChatApiError('rate_limit')
      if (status === 401) throw new ChatApiError('expired')
      if (status === 403) {
        throw new ChatApiError((await apiErrorCode(error)) === 'password_change_required' ? 'expired' : 'forbidden')
      }
      throw new ChatApiError('server')
    }
    // No response at all: backend down or timeout
    throw new ChatApiError('network')
  }
}
