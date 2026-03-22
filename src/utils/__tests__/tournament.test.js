import { describe, it, expect, beforeEach } from 'vitest'
import {
  generatePairs,
  calculateMatchesPerPair,
  determineTournamentStructure,
  generateGroupPhase,
  generateKnockoutBracket,
  createTournament,
  computeRoundRobinStandings,
  getRoundRobinWinnerPair,
  splitPairsIntoZones,
  maxRoundRobinZones,
  getRoundRobinZoneWinners,
  buildScheduledRoundRobinMatches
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

  describe('buildScheduledRoundRobinMatches', () => {
    it('orders four teams into three rounds with two matches per round', () => {
      const T0 = ['a1', 'a2']
      const T1 = ['b1', 'b2']
      const T2 = ['c1', 'c2']
      const T3 = ['d1', 'd2']
      const m = buildScheduledRoundRobinMatches([T0, T1, T2, T3], 1, {
        zoneLabel: 'Liga',
        idPrefix: 'g0'
      })
      expect(m).toHaveLength(6)
      expect(m.slice(0, 2).map((x) => x.round)).toEqual([
        'Liga · Ronda 1',
        'Liga · Ronda 1'
      ])
      expect(m.slice(2, 4).map((x) => x.round)).toEqual([
        'Liga · Ronda 2',
        'Liga · Ronda 2'
      ])
      expect(m.slice(4, 6).map((x) => x.round)).toEqual([
        'Liga · Ronda 3',
        'Liga · Ronda 3'
      ])
      expect(m[0].team1).toBe(T0)
      expect(m[0].team2).toBe(T3)
      expect(m[1].team1).toBe(T1)
      expect(m[1].team2).toBe(T2)
    })

    it('handles three teams with one match per scheduled round', () => {
      const a = ['a1', 'a2']
      const b = ['b1', 'b2']
      const c = ['c1', 'c2']
      const m = buildScheduledRoundRobinMatches([a, b, c], 1, { zoneLabel: 'Z' })
      expect(m).toHaveLength(3)
      expect(m.map((x) => x.round)).toEqual([
        'Z · Ronda 1',
        'Z · Ronda 2',
        'Z · Ronda 3'
      ])
    })
  })

  describe('createTournament round_robin', () => {
    it('should create a single-group round robin with no knockout bracket', () => {
      const players = ['A', 'B', 'C', 'D', 'E', 'F']
      const tournament = createTournament(players, {
        gamesPerSet: 4,
        setsPerMatch: 1,
        minMatchesPerPair: 5,
        format: 'round_robin'
      })

      expect(tournament.structure.format).toBe('round_robin')
      expect(tournament.structure.hasKnockout).toBe(false)
      expect(tournament.knockoutBracket).toEqual([])
      expect(tournament.groupPhase).toHaveLength(1)
      // 3 pairs -> 3 matches (3 choose 2)
      expect(tournament.groupPhase[0].matches).toHaveLength(3)
      expect(tournament.config.format).toBe('round_robin')
      expect(tournament.config.roundRobinZones).toBe(1)
      expect(tournament.structure.numZones).toBe(1)
      expect(tournament.config.tiebreakOnly).toBe(false)
      expect(tournament.config.minMatchesPerPair).toBe(1)
    })

    it('should persist tiebreakOnly and force one tiebreak line per match', () => {
      const players = ['A', 'B', 'C', 'D']
      const tournament = createTournament(players, {
        gamesPerSet: 7,
        setsPerMatch: 3,
        minMatchesPerPair: 1,
        format: 'knockout',
        tiebreakOnly: true
      })
      expect(tournament.config.tiebreakOnly).toBe(true)
      expect(tournament.config.gamesPerSet).toBe(7)
      expect(tournament.config.setsPerMatch).toBe(1)
    })

    it('should use pairsOverride when it matches the player list', () => {
      const players = ['A', 'B', 'C', 'D']
      const pairsOverride = [
        ['A', 'D'],
        ['B', 'C']
      ]
      const tournament = createTournament(players, {
        gamesPerSet: 4,
        setsPerMatch: 1,
        minMatchesPerPair: 1,
        format: 'knockout',
        pairsOverride
      })
      expect(tournament.pairs).toEqual([
        ['A', 'D'].sort(),
        ['B', 'C'].sort()
      ])
    })

    it('should create two zones with round-robin in each', () => {
      const players = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
      const tournament = createTournament(players, {
        gamesPerSet: 4,
        setsPerMatch: 1,
        minMatchesPerPair: 1,
        format: 'round_robin',
        roundRobinZones: 2
      })

      expect(tournament.structure.numZones).toBe(2)
      expect(tournament.groupPhase).toHaveLength(2)
      expect(tournament.groupPhase[0].pairs).toHaveLength(2)
      expect(tournament.groupPhase[1].pairs).toHaveLength(2)
      expect(tournament.groupPhase[0].matches).toHaveLength(1)
      expect(tournament.groupPhase[1].matches).toHaveLength(1)
      expect(tournament.groupPhase[0].matches[0].round).toMatch(/^Zona /)
    })
  })

  describe('splitPairsIntoZones / maxRoundRobinZones', () => {
    it('should split 10 items into balanced zones', () => {
      const pairs = Array.from({ length: 10 }, (_, i) => [`p${i}a`, `p${i}b`])
      const zones = splitPairsIntoZones(pairs, 3)
      expect(zones).toHaveLength(3)
      expect(zones[0].length + zones[1].length + zones[2].length).toBe(10)
      expect(zones.map((z) => z.length).sort((a, b) => b - a)).toEqual([4, 3, 3])
    })

    it('should cap max zones at floor(n/2)', () => {
      expect(maxRoundRobinZones(4)).toBe(2)
      expect(maxRoundRobinZones(5)).toBe(2)
      expect(maxRoundRobinZones(6)).toBe(3)
    })
  })

  describe('getRoundRobinZoneWinners', () => {
    it('should return one winner per zone', () => {
      const p0 = ['A', 'B']
      const p1 = ['C', 'D']
      const p2 = ['E', 'F']
      const p3 = ['G', 'H']
      const zoneA = {
        groupIndex: 1,
        pairs: [p0, p1],
        matches: [
          { id: 'z0-0', team1: p0, team2: p1, phase: 'RoundRobin', groupIndex: 1, round: 'Zona 1' }
        ]
      }
      const zoneB = {
        groupIndex: 2,
        pairs: [p2, p3],
        matches: [
          { id: 'z1-0', team1: p2, team2: p3, phase: 'RoundRobin', groupIndex: 2, round: 'Zona 2' }
        ]
      }
      const groupPhase = [zoneA, zoneB]
      const matchResults = {
        'z0-0': {
          winners: p1,
          losers: p0,
          team1SetsWon: 0,
          team2SetsWon: 1
        },
        'z1-0': {
          winners: p2,
          losers: p3,
          team1SetsWon: 1,
          team2SetsWon: 0
        }
      }
      const winners = getRoundRobinZoneWinners(groupPhase, matchResults)
      expect(winners).toHaveLength(2)
      expect(winners[0]).toEqual(['C', 'D'].sort())
      expect(winners[1]).toEqual(['E', 'F'].sort())
    })
  })

  describe('computeRoundRobinStandings', () => {
    it('should rank pairs by wins and set differential', () => {
      const p0 = ['A', 'B']
      const p1 = ['C', 'D']
      const p2 = ['E', 'F']
      const pairs = [p0, p1, p2]
      const groupPhase = [
        {
          groupIndex: 1,
          pairs,
          matches: [
            { id: 'rr-0', team1: p0, team2: p1, phase: 'Group', groupIndex: 1, round: 'Group 1' },
            { id: 'rr-1', team1: p0, team2: p2, phase: 'Group', groupIndex: 1, round: 'Group 1' },
            { id: 'rr-2', team1: p1, team2: p2, phase: 'Group', groupIndex: 1, round: 'Group 1' }
          ]
        }
      ]

      const matchResults = {
        'rr-0': {
          winners: p0,
          losers: p1,
          team1SetsWon: 1,
          team2SetsWon: 0
        },
        'rr-1': {
          winners: p0,
          losers: p2,
          team1SetsWon: 1,
          team2SetsWon: 0
        },
        'rr-2': {
          winners: p1,
          losers: p2,
          team1SetsWon: 1,
          team2SetsWon: 0
        }
      }

      const standings = computeRoundRobinStandings(pairs, groupPhase, matchResults)
      expect(standings[0].pair).toEqual(['A', 'B'].sort())
      expect(getRoundRobinWinnerPair(pairs, groupPhase, matchResults)).toEqual(['A', 'B'].sort())
    })
  })
})

