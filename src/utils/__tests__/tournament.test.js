import { describe, it, expect, beforeEach } from 'vitest'
import {
  generatePairs,
  calculateMatchesPerPair,
  determineTournamentStructure,
  generateGroupPhase,
  generateKnockoutBracket
} from '../tournament'

describe('Tournament Utilities', () => {
  describe('generatePairs', () => {
    it('should generate pairs from even number of players', () => {
      const players = ['Alice', 'Bob', 'Charlie', 'Diana']
      const pairs = generatePairs(players)
      
      expect(pairs).toHaveLength(2)
      expect(pairs[0]).toHaveLength(2)
      expect(pairs[1]).toHaveLength(2)
      
      // All players should be in pairs
      const allPlayersInPairs = pairs.flat()
      expect(allPlayersInPairs.sort()).toEqual(players.sort())
    })

    it('should throw error for odd number of players', () => {
      const players = ['Alice', 'Bob', 'Charlie']
      
      expect(() => generatePairs(players)).toThrow('Number of players must be even to create pairs')
    })

    it('should handle 2 players', () => {
      const players = ['Alice', 'Bob']
      const pairs = generatePairs(players)
      
      expect(pairs).toHaveLength(1)
      expect(pairs[0]).toEqual(['Alice', 'Bob'].sort())
    })

    it('should handle 8 players', () => {
      const players = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
      const pairs = generatePairs(players)
      
      expect(pairs).toHaveLength(4)
      pairs.forEach(pair => {
        expect(pair).toHaveLength(2)
      })
    })
  })

  describe('calculateMatchesPerPair', () => {
    it('should calculate matches per pair correctly', () => {
      const pairs = [['Alice', 'Bob'], ['Charlie', 'Diana']]
      const minMatchesPerPair = 3
      
      const result = calculateMatchesPerPair(pairs, minMatchesPerPair)
      
      expect(result).toEqual({
        'Alice|Bob': 3,
        'Charlie|Diana': 3
      })
    })

    it('should handle different minimum matches', () => {
      const pairs = [['Alice', 'Bob']]
      const minMatchesPerPair = 5
      
      const result = calculateMatchesPerPair(pairs, minMatchesPerPair)
      
      expect(result).toEqual({
        'Alice|Bob': 5
      })
    })
  })

  describe('determineTournamentStructure', () => {
    it('should return Final only for 2 pairs', () => {
      const structure = determineTournamentStructure(2)
      
      expect(structure.hasGroupPhase).toBe(false)
      expect(structure.groupSize).toBe(0)
      expect(structure.knockoutRounds).toEqual(['Final'])
    })

    it('should return Semifinal and Final for 3 pairs', () => {
      const structure = determineTournamentStructure(3)
      
      expect(structure.hasGroupPhase).toBe(false)
      expect(structure.groupSize).toBe(0)
      expect(structure.knockoutRounds).toEqual(['Semifinal', 'Final'])
    })

    it('should return Semifinal and Final for 4 pairs', () => {
      const structure = determineTournamentStructure(4)
      
      expect(structure.hasGroupPhase).toBe(false)
      expect(structure.groupSize).toBe(0)
      expect(structure.knockoutRounds).toEqual(['Semifinal', 'Final'])
    })

    it('should return Quarterfinal, Semifinal, Final for 5-8 pairs', () => {
      const structure = determineTournamentStructure(8)
      
      expect(structure.hasGroupPhase).toBe(false)
      expect(structure.groupSize).toBe(0)
      expect(structure.knockoutRounds).toEqual(['Quarterfinal', 'Semifinal', 'Final'])
    })

    it('should include group phase for 9-12 pairs', () => {
      const structure = determineTournamentStructure(10)
      
      expect(structure.hasGroupPhase).toBe(true)
      expect(structure.groupSize).toBeGreaterThan(0)
      expect(structure.knockoutRounds).toEqual(['Semifinal', 'Final'])
    })

    it('should include group phase with quarterfinals for 13+ pairs', () => {
      const structure = determineTournamentStructure(16)
      
      expect(structure.hasGroupPhase).toBe(true)
      expect(structure.groupSize).toBeGreaterThan(0)
      expect(structure.knockoutRounds).toEqual(['Quarterfinal', 'Semifinal', 'Final'])
    })
  })

  describe('generateGroupPhase', () => {
    it('should generate group phase matches correctly', () => {
      const pairs = [
        ['A', 'B'],
        ['C', 'D'],
        ['E', 'F'],
        ['G', 'H']
      ]
      const groupSize = 4
      
      const groupPhase = generateGroupPhase(pairs, groupSize)
      
      expect(groupPhase).toHaveLength(1) // One group
      expect(groupPhase[0].pairs).toHaveLength(4)
      expect(groupPhase[0].matches.length).toBeGreaterThan(0)
    })

    it('should create round-robin matches within groups', () => {
      const pairs = [
        ['A', 'B'],
        ['C', 'D'],
        ['E', 'F'],
        ['G', 'H']
      ]
      const groupSize = 4
      
      const groupPhase = generateGroupPhase(pairs, groupSize)
      const matches = groupPhase[0].matches
      
      // For 4 pairs, should have 6 matches (4 choose 2)
      expect(matches.length).toBe(6)
      
      // Each match should have phase and round
      matches.forEach(match => {
        expect(match.phase).toBe('Group')
        expect(match.team1).toBeDefined()
        expect(match.team2).toBeDefined()
      })
    })
  })

  describe('generateKnockoutBracket', () => {
    it('should generate knockout bracket for 4 pairs', () => {
      const pairs = [
        ['A', 'B'],
        ['C', 'D'],
        ['E', 'F'],
        ['G', 'H']
      ]
      const structure = {
        hasGroupPhase: false,
        knockoutRounds: ['Semifinal', 'Final']
      }
      
      const bracket = generateKnockoutBracket(pairs, structure)
      
      expect(bracket).toHaveLength(2) // Semifinal and Final
      expect(bracket[0].round).toBe('Semifinal')
      expect(bracket[0].matches).toHaveLength(2) // 4 pairs / 2 = 2 matches
      expect(bracket[1].round).toBe('Final')
      expect(bracket[1].matches).toHaveLength(1) // 2 winners / 2 = 1 match
    })

    it('should generate knockout bracket for 8 pairs', () => {
      const pairs = Array.from({ length: 8 }, (_, i) => [`P${i}1`, `P${i}2`])
      const structure = {
        hasGroupPhase: false,
        knockoutRounds: ['Quarterfinal', 'Semifinal', 'Final']
      }
      
      const bracket = generateKnockoutBracket(pairs, structure)
      
      expect(bracket).toHaveLength(3)
      expect(bracket[0].round).toBe('Quarterfinal')
      expect(bracket[0].matches).toHaveLength(4) // 8 pairs / 2 = 4 matches
      expect(bracket[1].round).toBe('Semifinal')
      expect(bracket[1].matches).toHaveLength(2) // 4 winners / 2 = 2 matches
      expect(bracket[2].round).toBe('Final')
      expect(bracket[2].matches).toHaveLength(1) // 2 winners / 2 = 1 match
    })

    it('should generate matches with correct structure', () => {
      const pairs = [
        ['A', 'B'],
        ['C', 'D']
      ]
      const structure = {
        hasGroupPhase: false,
        knockoutRounds: ['Final']
      }
      
      const bracket = generateKnockoutBracket(pairs, structure)
      
      const match = bracket[0].matches[0]
      expect(match).toHaveProperty('id')
      expect(match).toHaveProperty('phase')
      expect(match).toHaveProperty('round')
      expect(match).toHaveProperty('team1')
      expect(match).toHaveProperty('team2')
    })
  })
})

