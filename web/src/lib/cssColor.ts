/**
 * MapLibre no entiende color-mix() ni variables CSS: se pinta el valor en un
 * canvas de 1×1 y se lee como rgb() para pasarle un color que sí entiende.
 */
export function cssVarToRgb(name: string, root: HTMLElement = document.documentElement): string {
  const probe = document.createElement('span')
  probe.style.color = `var(${name})`
  probe.style.display = 'none'
  root.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  const ctx = document.createElement('canvas').getContext('2d')
  if (!ctx) return resolved
  ctx.fillStyle = '#000'
  ctx.fillStyle = resolved
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}
