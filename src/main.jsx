import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ToastProvider } from './context/ToastContext.jsx'
import { DevProvider } from './context/DevContext.jsx'
import './index.css'
import './extras.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <AuthProvider>
      <ToastProvider>
        <DevProvider>
          <App />
        </DevProvider>
      </ToastProvider>
    </AuthProvider>
  </BrowserRouter>
)