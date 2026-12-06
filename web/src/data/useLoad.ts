import { useEffect, useState } from 'react'

export type Load<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'missing' }

/** Carga un JSON estático; `key` cambia cuando hay que volver a pedirlo. */
export function useLoad<T>(load: () => Promise<T | null>, key: string): Load<T> {
  const [state, setState] = useState<{ key: string; value: Load<T> }>({ key, value: { status: 'loading' } })
  useEffect(() => {
    let live = true
    load().then((data) => {
      if (live) setState({ key, value: data === null ? { status: 'missing' } : { status: 'ready', data } })
    })
    return () => {
      live = false
    }
    // `load` se identifica por `key`; así no se repite la petición en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state.key === key ? state.value : { status: 'loading' }
}
