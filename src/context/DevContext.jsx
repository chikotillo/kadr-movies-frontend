import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'
import { loadDevelopers } from '../services/devApi'

const DevContext = createContext({ map: {}, isDev: false, ready: true })
export const useDev = () => useContext(DevContext)

export function DevProvider({ children }) {
  const { user } = useAuth()
  const [map, setMap] = useState({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadDevelopers()
      .then((m) => !cancelled && setMap(m))
      .catch(() => {})
      .finally(() => !cancelled && setReady(true))
    return () => { cancelled = true }
  }, [])

  const isDev = !!(user && map[user.id])
  return <DevContext.Provider value={{ map, isDev, ready }}>{children}</DevContext.Provider>
}