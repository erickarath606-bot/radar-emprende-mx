import { afterEach, expect, test, vi } from 'vitest'
import { fetchLive } from './live'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

test('la búsqueda en vivo no espera para siempre', async () => {
  vi.stubEnv('VITE_LIVE_URL', 'https://w.example')
  const spy = vi.fn(async () => new Response('{}', { status: 200 }))
  vi.stubGlobal('fetch', spy)
  await fetchLive('llaveros')
  const init = (spy.mock.calls[0] as unknown[])[1] as RequestInit | undefined
  expect(init?.signal).toBeInstanceOf(AbortSignal)
})
