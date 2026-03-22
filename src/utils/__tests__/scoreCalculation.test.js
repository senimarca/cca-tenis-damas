import { describe, it, expect } from 'vitest'
import {
  calculateMatchPoints,
  POINTS_PER_MATCH_WON,
  ROUND_ROBIN_CHAMPION_BONUS_PER_PLAYER
} from '../scoreCalculation'

describe('calculateMatchPoints', () => {
  it('should award points only to the match winner (per player amount)', () => {
    const match = {
      sets: [
        { team1Score: 6, team2Score: 4 },
        { team1Score: 6, team2Score: 3 }
      ],
      team1: ['Player1', 'Player2'],
      team2: ['Player3', 'Player4']
    }

    const result = calculateMatchPoints(match, false)
    expect(result.team1Points).toBe(POINTS_PER_MATCH_WON)
    expect(result.team2Points).toBe(0)
  })

  it('should award winner side when team2 wins overall', () => {
    const match = {
      sets: [
        { team1Score: 4, team2Score: 6 },
        { team1Score: 3, team2Score: 6 }
      ],
      team1: ['Player1', 'Player2'],
      team2: ['Player3', 'Player4']
    }

    const result = calculateMatchPoints(match, false)
    expect(result.team1Points).toBe(0)
    expect(result.team2Points).toBe(POINTS_PER_MATCH_WON)
  })

  it('should use team1SetsWon / team2SetsWon when provided', () => {
    const match = {
      sets: [{ team1Score: 6, team2Score: 4 }],
      team1SetsWon: 0,
      team2SetsWon: 1,
      team1: ['A', 'B'],
      team2: ['C', 'D']
    }
    const result = calculateMatchPoints(match, false)
    expect(result.team1Points).toBe(0)
    expect(result.team2Points).toBe(POINTS_PER_MATCH_WON)
  })

  it('should award nothing when each team won the same number of sets', () => {
    const match = {
      sets: [
        { team1Score: 6, team2Score: 4 },
        { team1Score: 3, team2Score: 6 }
      ],
      team1: ['Player1', 'Player2'],
      team2: ['Player3', 'Player4']
    }
    const result = calculateMatchPoints(match, false)
    expect(result.team1Points).toBe(0)
    expect(result.team2Points).toBe(0)
  })

  it('should treat tournament matches like regular (per match won)', () => {
    const match = {
      sets: [{ team1Score: 6, team2Score: 2 }],
      team1: ['Player1', 'Player2'],
      team2: ['Player3', 'Player4']
    }
    const result = calculateMatchPoints(match, true, { phase: 'Final' })
    expect(result.team1Points).toBe(POINTS_PER_MATCH_WON)
    expect(result.team2Points).toBe(0)
  })

  it('should export round-robin champion bonus constant', () => {
    expect(ROUND_ROBIN_CHAMPION_BONUS_PER_PLAYER).toBeGreaterThan(0)
  })

  describe('Edge cases', () => {
    it('should handle empty sets array', () => {
      const match = {
        sets: [],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(0)
      expect(result.team2Points).toBe(0)
    })

    it('should handle missing sets array', () => {
      const match = {
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(0)
      expect(result.team2Points).toBe(0)
    })

    it('should handle overall tie (same sets won)', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 },
          { team1Score: 4, team2Score: 6 }
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(0)
      expect(result.team2Points).toBe(0)
    })
  })
})
