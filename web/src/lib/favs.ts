const KEY = 'radar-favs'
const SLUG = /^[a-z0-9-]{1,80}$/

export function loadFavs(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string' && SLUG.test(s)) : []
  } catch {
    return []
  }
}

export function toggleFav(slug: string): string[] {
  const now = loadFavs()
  const next = now.includes(slug) ? now.filter((s) => s !== slug) : [...now, slug]
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Navegación privada o cuota llena: el botón sigue funcionando en esta visita.
  }
  return next
}
