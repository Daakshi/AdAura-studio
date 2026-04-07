import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import App from './App'
import './index.css'
import SmoothScroll from './components/common/SmoothScroll'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

if (!googleClientId || googleClientId === 'YOUR_GOOGLE_CLIENT_ID_HERE') {
  console.error(
    '[AdAura] ⚠️  VITE_GOOGLE_CLIENT_ID is not set.\n' +
    'Create a .env file in the project root and add:\n' +
    'VITE_GOOGLE_CLIENT_ID=your_actual_client_id\n' +
    'Get your Client ID from: https://console.cloud.google.com/apis/credentials'
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={googleClientId || 'missing-client-id'}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SmoothScroll>
          <App />
        </SmoothScroll>
      </BrowserRouter>
    </GoogleOAuthProvider>
  </React.StrictMode>,
)
