import { AppRouter } from './app/router'
import { AppProviders } from './app/providers'
import { ChatWidget } from '@/components/chat/ChatWidget'
import { useAuthStore } from '@/store/authStore'

/** AirBot is offered only to signed-in accounts the server has enabled it for */
function Assistant() {
  const user = useAuthStore((s) => s.user)
  if (!user || user.must_change_password || !user.permissions.use_chatbot) return null
  return <ChatWidget />
}

function App() {
  return (
    <AppProviders>
      <AppRouter />
      <Assistant />
    </AppProviders>
  )
}

export default App
