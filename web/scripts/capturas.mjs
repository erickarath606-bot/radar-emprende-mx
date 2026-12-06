// Capturas del sitio en 5 anchos y 3 temas, revisión de desbordes horizontales y axe-core.
// Uso: node scripts/capturas.mjs http://localhost:5174 ../diseno/capturas
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const base = process.argv[2] ?? 'http://localhost:5174'
const outDir = process.argv[3] ?? '../diseno/capturas'
mkdirSync(outDir, { recursive: true })

const WIDTHS = [320, 390, 768, 1024, 1440]
const THEMES = {
  'rosa-claro': { theme: 'rosa', custom: '#7A3FD1', mode: 'light', contrast: false, scale: 1 },
  'rosa-oscuro': { theme: 'rosa', custom: '#7A3FD1', mode: 'dark', contrast: false, scale: 1 },
  universal: { theme: 'universal', custom: '#7A3FD1', mode: 'light', contrast: false, scale: 1 },
}
const PAGES = {
  inicio: '/#/',
  ficha: '/#/p/velas-aromaticas',
  comparar: '/#/comparar?p=velas-aromaticas,salsa-macha',
  metodo: '/#/metodo',
}

const browser = await chromium.launch()
const problems = []
for (const [themeName, prefs] of Object.entries(THEMES)) {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    await ctx.addInitScript((p) => localStorage.setItem('radar-prefs', JSON.stringify(p)), prefs)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push(`${themeName} ${width} error JS: ${e.message}`))
    for (const [pageName, path] of Object.entries(PAGES)) {
      await page.goto(base + path, { waitUntil: 'networkidle' })
      await page.waitForTimeout(400)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (overflow > 0) problems.push(`${pageName} ${themeName} ${width}px: desborde horizontal de ${overflow}px`)
      await page.screenshot({ path: join(outDir, `sitio-${pageName}-${themeName}-${width}.png`), fullPage: true })
      if (width === 1440 || width === 390) {
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
        for (const v of axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')) {
          problems.push(`${pageName} ${themeName} ${width}px axe ${v.impact}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`)
        }
      }
    }
    await ctx.close()
  }
}
await browser.close()
console.log(problems.length ? problems.join('\n') : 'Sin desbordes ni errores serios de axe.')
