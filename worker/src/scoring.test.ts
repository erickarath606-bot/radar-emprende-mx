import { expect, test } from 'vitest'
import cases from './fixtures/scoring.json'
import { opportunity, type Series } from './scoring'

type Case = {
  name: string
  interest: Series
  pop: Series
  spend: Series
  internet: Series
  competition: Series
  expected: { state: string; score: number; reason: string }[]
}

test.each(cases as Case[])('igual que Python: $name', (c) => {
  const got = opportunity(c.interest, c.pop, c.spend, c.internet, c.competition)
  const byState = new Map(got.map((o) => [o.state, o]))
  expect(got).toHaveLength(32)
  for (const e of c.expected) {
    const g = byState.get(e.state)!
    expect(Math.abs(g.score - e.score), e.state).toBeLessThanOrEqual(0.051)
    expect(g.reason, e.state).toBe(e.reason)
  }
})
