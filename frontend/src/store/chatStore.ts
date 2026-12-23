import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { ChatApiError, sendChatMessage } from '@/services/chatApi'
import type { ChatErrorKind, ChatMessage } from '@/components/types/chat'

export const MAX_MESSAGE_LENGTH = 500
const MAX_STORED_MESSAGES = 100

const WELCOME_TEXT =
  "Hello 👋 I'm AirBot. Ask me about pollution levels, AQI trends, district comparisons and health insights for Bihar."

const ERROR_TEXT: Record<ChatErrorKind, string> = {
  network: "Couldn't reach the assistant. Please try again.",
  server: "Couldn't reach the assistant. Please try again.",
  rate_limit: "You're sending messages too quickly. Please wait a moment.",
  forbidden: 'AirBot is not enabled for your account. The platform administrator can enable it.',
  expired: 'Your session has ended. Sign in again to continue the conversation.',
}

interface ChatState {
  isOpen: boolean
  isMaximized: boolean
  isSending: boolean
  messages: ChatMessage[]
  open: () => void
  close: () => void
  toggle: () => void
  toggleMaximize: () => void
  setMaximized: (value: boolean) => void
  send: (text: string) => Promise<void>
  retry: (messageId: string) => Promise<void>
  clear: () => void
}

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

const welcomeMessage = (): ChatMessage => ({
  id: createId(),
  role: 'bot',
  text: WELCOME_TEXT,
  createdAt: Date.now(),
})

const capMessages = (messages: ChatMessage[]) => messages.slice(-MAX_STORED_MESSAGES)

// sessionStorage can throw (private mode, blocked site data, quota); never let that break the chat
const safeSessionStorage: StateStorage = {
  getItem: (name) => {
    try {
      return sessionStorage.getItem(name)
    } catch {
      return null
    }
  },
  setItem: (name, value) => {
    try {
      sessionStorage.setItem(name, value)
    } catch {
      // ignore: the conversation just won't survive a reload
    }
  },
  removeItem: (name) => {
    try {
      sessionStorage.removeItem(name)
    } catch {
      // ignore
    }
  },
}

// Bumped by clear() so a reply that arrives after clearing is dropped
let conversationId = 0

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => {
      const append = (message: ChatMessage) =>
        set((state) => ({ messages: capMessages([...state.messages, message]) }))

      const requestReply = async (userMessage: ChatMessage) => {
        const requestConversation = conversationId
        set({ isSending: true })
        try {
          const response = await sendChatMessage(userMessage.text)
          if (requestConversation !== conversationId) return
          append({
            id: createId(),
            role: 'bot',
            text: response.reply,
            data: response.data,
            createdAt: Date.now(),
          })
        } catch (error) {
          if (requestConversation !== conversationId) return
          const kind = error instanceof ChatApiError ? error.kind : 'network'
          append({
            id: createId(),
            role: 'bot',
            text: ERROR_TEXT[kind],
            status: 'error',
            retryOf: userMessage.id,
            createdAt: Date.now(),
          })
        } finally {
          if (requestConversation === conversationId) set({ isSending: false })
        }
      }

      return {
        isOpen: false,
        isMaximized: false,
        isSending: false,
        messages: [],

        open: () =>
          set((state) => ({
            isOpen: true,
            messages: state.messages.length ? state.messages : [welcomeMessage()],
          })),
        close: () => set({ isOpen: false, isMaximized: false }),
        toggle: () => (get().isOpen ? get().close() : get().open()),

        toggleMaximize: () => set((state) => ({ isMaximized: !state.isMaximized })),
        setMaximized: (value) => set({ isMaximized: value }),

        send: async (text) => {
          const trimmed = text.trim().slice(0, MAX_MESSAGE_LENGTH)
          if (!trimmed || get().isSending) return

          const userMessage: ChatMessage = {
            id: createId(),
            role: 'user',
            text: trimmed,
            createdAt: Date.now(),
          }
          append(userMessage)
          await requestReply(userMessage)
        },

        retry: async (messageId) => {
          if (get().isSending) return
          const errorMessage = get().messages.find((m) => m.id === messageId)
          const original = get().messages.find((m) => m.id === errorMessage?.retryOf)

          set((state) => ({ messages: state.messages.filter((m) => m.id !== messageId) }))
          if (original) await requestReply(original)
        },

        clear: () => {
          conversationId += 1
          set({ messages: [welcomeMessage()], isSending: false })
        },
      }
    },
    {
      name: 'airbot-chat',
      storage: createJSONStorage(() => safeSessionStorage),
      // open/maximized state intentionally resets on reload
      partialize: (state) => ({ messages: state.messages }),
    }
  )
)
