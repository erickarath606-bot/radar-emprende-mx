import type { ThemeId } from './theme'

export interface Palette {
  id: Exclude<ThemeId, 'propio'>
  name: string
  note: string
  colors: string[]
}

export const PALETTES: Palette[] = [
  { id: 'rosa', name: 'Rosa mexicano', note: 'La del sitio', colors: ['#D1006F', '#1B1F3B', '#F3F5F9'] },
  { id: 'agave', name: 'Agave', note: 'Verde sereno', colors: ['#0F6B5C', '#13241F', '#EFF4F1'] },
  { id: 'talavera', name: 'Talavera', note: 'Azul cobalto', colors: ['#1E3FA8', '#101A3A', '#F1F4FB'] },
  { id: 'cempasuchil', name: 'Cempasúchil', note: 'Naranja cálido', colors: ['#C25A00', '#2A1A0C', '#FBF6EE'] },
  {
    id: 'universal',
    name: 'Universal',
    note: 'Se distingue con daltonismo',
    colors: ['#0072B2', '#009E73', '#D55E00', '#FDE725', '#440154'],
  },
]
