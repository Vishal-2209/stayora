import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import './index.css'
import App from './App.jsx'

// A 402 is the backend refusing on plan grounds, not a connection that will
// heal on the next attempt. React Query retries every failure three times by
// default, and each retry re-opened the upgrade dialog after the user had
// already dismissed it, so one locked page cost three separate cancels before
// it finally settled. Refusals therefore fail once; everything else keeps the
// usual three retries.
const retryUnlessGated = (failureCount, error) =>
  error?.response?.status === 402 ? false : failureCount < 3

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: retryUnlessGated },
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
