import { describe, it, expect } from 'vitest'
import {
  buildMatchResult,
  calculateMatchPoints,
  isDrawResult,
  POINTS_PER_MATCH_DRAWN
} from '../scoreCalculation'
import { computeRoundRobinStandings, getRoundRobinChampionsByZone } from '../tournament'

const AB = ['A', 'B']
const CD = ['C', 'D']
const EF = ['E', 'F']

const set = (team1Score, team2Score) => ({ team1Score, team2Score })
const match = (id, team1, team2) => ({ id, team1, team2 })
const zone = {
  pairs: [AB, CD, EF],
  matches: [match('1', AB, CD), match('2', AB, EF), match('3', CD, EF)]
}
const results = (...scores) =>
  Object.fromEntries(
    zone.matches.map((m, i) => [m.id, buildMatchResult(m, [set(...scores[i])])])
  )

describe('draws', () => {
  it('treats a tied set as a draw with no winners or losers', () => {
    const r = buildMatchResult(match('1', AB, CD), [set(3, 3)])
    expect(r).toMatchObject({ team1SetsWon: 0, team2SetsWon: 0, winners: [], losers: [] })
    expect(isDrawResult(r)).toBe(true)
  })

  it('treats split sets as a draw instead of a team 2 win', () => {
    const r = buildMatchResult(match('1', AB, CD), [set(4, 2), set(1, 4)])
    expect(isDrawResult(r)).toBe(true)
  })

  it('recognises a draw read back from the database', () => {
    expect(isDrawResult({ winners: ['', ''] })).toBe(true)
    expect(isDrawResult({ winners: AB })).toBe(false)
    expect(isDrawResult(undefined)).toBe(false)
  })

  it('awards draw points to both teams', () => {
    const r = buildMatchResult(match('1', AB, CD), [set(3, 3)])
    expect(calculateMatchPoints(r)).toEqual({
      team1Points: POINTS_PER_MATCH_DRAWN,
      team2Points: POINTS_PER_MATCH_DRAWN
    })
  })

  it('ranks by points, counting a win as 2 and a draw as 1', () => {
    const table = computeRoundRobinStandings(zone.pairs, [zone], results([3, 3], [4, 1], [2, 2]))
    expect(table.map((r) => [r.pair.join(''), r.points, r.wins, r.draws, r.losses])).toEqual([
      ['AB', 3, 1, 1, 0],
      ['CD', 2, 0, 2, 0],
      ['EF', 1, 0, 1, 1]
    ])
  })

  it('breaks a tie on points and sets by game difference', () => {
    // Each pair wins once; CD has the best game difference
    const r = results([4, 3], [1, 4], [4, 0])
    expect(getRoundRobinChampionsByZone([zone], r)).toEqual([[CD]])
  })

  it('names joint champions when pairs are level on everything', () => {
    const r = results([3, 3], [3, 3], [3, 3])
    expect(getRoundRobinChampionsByZone([zone], r)).toEqual([[AB, CD, EF]])
  })
})
