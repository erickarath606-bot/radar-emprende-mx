import { stateName } from '../lib/states'
import type { Reason, StateCode } from '../data/types'

export const REASON_LABEL: Record<Reason, string> = {
  hueco_real: 'Hueco real',
  sin_demanda: 'Sin demanda',
  bajo_poder_compra: 'Bajo poder de compra',
  poblacion_chica: 'Población chica',
  brecha_digital: 'Brecha digital',
  mucha_competencia: 'Mucha competencia',
  mercado_normal: 'Mercado normal',
  sin_datos_competencia: 'Falta medir competencia',
}

export const REASON_HELP: Record<Reason, string> = {
  hueco_real: 'Hay interés, gente que puede comprar y pocos negocios ofreciéndolo.',
  sin_demanda: 'Casi nadie lo busca en este estado.',
  bajo_poder_compra: 'El gasto de los hogares en esta categoría está entre los más bajos del país.',
  poblacion_chica: 'Hay poca población para sostener muchas ventas.',
  brecha_digital: 'Pocos hogares tienen internet; conviene venta física más que en línea.',
  mucha_competencia: 'Ya hay muchos negocios por habitante.',
  mercado_normal: 'Ni hueco claro ni saturado.',
  sin_datos_competencia: 'Aún no tenemos cuántos negocios lo venden; el índice no puede marcar huecos.',
}

const TONE: Record<Reason, 'good' | 'bad' | 'neutral'> = {
  hueco_real: 'good',
  sin_demanda: 'bad',
  bajo_poder_compra: 'bad',
  poblacion_chica: 'neutral',
  brecha_digital: 'bad',
  mucha_competencia: 'neutral',
  mercado_normal: 'neutral',
  sin_datos_competencia: 'neutral',
}

type Item = { state: StateCode; score: number; reason: Reason }
type Props = { items: Item[]; limit?: number }

export function OpportunityList({ items, limit = 5 }: Props) {
  return (
    <ol className="rank">
      {items.slice(0, limit).map((o) => (
        <li key={o.state + o.reason}>
          <span className="place">{stateName(o.state)}</span>
          <span className="score" aria-label={`Índice ${o.score} de 100`}>{Math.round(o.score)}</span>
          <span>
            <span className={`tag ${TONE[o.reason]}`} title={REASON_HELP[o.reason]}>
              {REASON_LABEL[o.reason]}
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}
