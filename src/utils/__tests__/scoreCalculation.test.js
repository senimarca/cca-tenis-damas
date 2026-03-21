import { describe, it, expect } from 'vitest'
import { calculateMatchPoints } from '../scoreCalculation'

describe('calculateMatchPoints', () => {
  describe('Regular matches (non-tournament)', () => {
    it('should calculate points per set won based on game difference', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }, // Team 1 wins, gets 2 points
          { team1Score: 6, team2Score: 3 }  // Team 1 wins, gets 3 points
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(5) // 2 + 3 = 5
      expect(result.team2Points).toBe(0) // Team 2 won no sets
    })

    it('should give points to both teams if they each won sets', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }, // Team 1 wins, gets 2 points
          { team1Score: 3, team2Score: 6 }  // Team 2 wins, gets 3 points
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(2) // Won first set by 2
      expect(result.team2Points).toBe(3) // Won second set by 3
    })

    it('should handle close sets correctly', () => {
      const match = {
        sets: [
          { team1Score: 7, team2Score: 6 } // Team 1 wins by 1
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(1) // 7 - 6 = 1
      expect(result.team2Points).toBe(0)
    })

    it('should handle multiple sets correctly', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 2 }, // Team 1: 4 points
          { team1Score: 4, team2Score: 6 }, // Team 2: 2 points
          { team1Score: 6, team2Score: 1 }  // Team 1: 5 points
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(9) // 4 + 5 = 9
      expect(result.team2Points).toBe(2) // 2
    })
  })

  describe('Tournament matches - base bonus per set', () => {
    it('should add 2 point bonus per set won in tournament matches', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 } // Team 1 wins by 2
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, true)
      expect(result.team1Points).toBe(4) // (6 - 4) + 2 = 4
      expect(result.team2Points).toBe(0)
    })

    it('should add bonus to each set won', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }, // Team 1: (6-4) + 2 = 4
          { team1Score: 6, team2Score: 3 }  // Team 1: (6-3) + 2 = 5
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, true)
      expect(result.team1Points).toBe(9) // 4 + 5 = 9
      expect(result.team2Points).toBe(0)
    })

    it('should add bonus to both teams if they each won sets', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }, // Team 1: (6-4) + 2 = 4
          { team1Score: 3, team2Score: 6 }  // Team 2: (6-3) + 2 = 5
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, true)
      expect(result.team1Points).toBe(4)
      expect(result.team2Points).toBe(5)
    })
  })

  describe('Tournament matches - knockout phase bonuses', () => {
    it('should add 1 point bonus per set for Quarterfinal matches (total 3 per set)', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 } // Team 1: (6-4) + 2 + 1 = 5
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { phase: 'Quarterfinal' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(5) // (6 - 4) + 2 + 1 = 5
      expect(result.team2Points).toBe(0)
    })

    it('should add 2 point bonus per set for Semifinal matches (total 4 per set)', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 } // Team 1: (6-4) + 2 + 2 = 6
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { phase: 'Semifinal' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(6) // (6 - 4) + 2 + 2 = 6
      expect(result.team2Points).toBe(0)
    })

    it('should add 3 point bonus per set for Final matches (total 5 per set)', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 } // Team 1: (6-4) + 2 + 3 = 7
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { phase: 'Final' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(7) // (6 - 4) + 2 + 3 = 7
      expect(result.team2Points).toBe(0)
    })

    it('should use round property if phase is not provided', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { round: 'Final' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(7) // (6 - 4) + 2 + 3 = 7
      expect(result.team2Points).toBe(0)
    })

    it('should only add base 2 point bonus per set for Group phase matches', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { phase: 'Group' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(4) // (6 - 4) + 2 = 4 (no additional bonus for Group)
      expect(result.team2Points).toBe(0)
    })

    it('should apply bonus to multiple sets in knockout matches', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 }, // Team 1: (6-4) + 2 + 3 = 7
          { team1Score: 6, team2Score: 3 }  // Team 1: (6-3) + 2 + 3 = 8
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const metadata = { phase: 'Final' }
      const result = calculateMatchPoints(match, true, metadata)
      expect(result.team1Points).toBe(15) // 7 + 8 = 15
      expect(result.team2Points).toBe(0)
    })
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

    it('should handle tied sets (no points awarded)', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 6 } // Tie - no points
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(0)
      expect(result.team2Points).toBe(0)
    })

    it('should handle sets with missing scores', () => {
      const match = {
        sets: [
          { team1Score: 6, team2Score: 4 },
          { team1Score: null, team2Score: null } // Missing scores
        ],
        team1: ['Player1', 'Player2'],
        team2: ['Player3', 'Player4']
      }
      
      const result = calculateMatchPoints(match, false)
      expect(result.team1Points).toBe(2) // Only first set counts
      expect(result.team2Points).toBe(0)
    })
  })
})
