import { AppRouter } from './app/router'
import { AppProviders } from './app/providers'
import { ChatWidget } from '@/components/chat/ChatWidget'

function App() {
  return (
    <AppProviders>
      <AppRouter />
      <ChatWidget />
    </AppProviders>
  )
}

export default App