import { useEffect, useState } from 'react'
import { getDbLifecycleStatus, subscribeDbLifecycle, type DbLifecycleEvent } from '../db/client'

export function useDbLifecycleStatus(): DbLifecycleEvent {
  const [status, setStatus] = useState<DbLifecycleEvent>(() => getDbLifecycleStatus())

  useEffect(() => {
    const unsubscribe = subscribeDbLifecycle((event) => {
      setStatus(event)
    })
    // Read after subscribing so a transition during setup is not missed; callback/read both converge on latest status.
    setStatus(getDbLifecycleStatus())
    return unsubscribe
  }, [])

  return status
}
