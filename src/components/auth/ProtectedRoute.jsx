import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'

/**
 * Decode the JWT payload without verifying the signature (client-side only).
 * Returns null if the token is malformed.
 */
function decodeJwtPayload(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(base64))
  } catch {
    return null
  }
}

/**
 * ProtectedRoute — Redirects unauthenticated or expired-token users to /login.
 * Passes `from` in location state so login can redirect back after success.
 */
export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem('adaura_token')
  const location = useLocation()

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Check token expiry client-side to avoid hitting the backend with a stale token
  const payload = decodeJwtPayload(token)
  const nowSec = Math.floor(Date.now() / 1000)
  if (!payload || (payload.exp && payload.exp < nowSec)) {
    localStorage.removeItem('adaura_token')
    localStorage.removeItem('adaura_user')
    sessionStorage.removeItem('isLoggedIn')
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return children
}
