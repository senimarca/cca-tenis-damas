import { useMemo, useState, useEffect } from 'react'
import { getScores } from '../utils/storage'

function Statistics({ players, matches }) {
  const [scores, setScores] = useState([])
  const [selectedTimeframe, setSelectedTimeframe] = useState('12weeks')

  // Load scores from database
  useEffect(() => {
    const loadScores = async () => {
      try {
        const allScores = await getScores()
        setScores(allScores)
      } catch (error) {
        console.error('Error loading scores:', error)
        setScores([])
      }
    }
    loadScores()
  }, [])

  // Get available months from matches
  const availableMonths = useMemo(() => {
    const monthsSet = new Set()
    matches.forEach(match => {
      if (match.date) {
        const date = new Date(match.date)
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
        monthsSet.add(monthKey)
      }
    })
    return Array.from(monthsSet).sort().reverse()
  }, [matches])

  // Filter matches by selected timeframe
  const filteredMatches = useMemo(() => {
    if (!selectedTimeframe) return matches
    
    // Handle week-based timeframes
    if (selectedTimeframe === '52weeks' || selectedTimeframe === '12weeks') {
      const now = new Date()
      const weeksAgo = new Date(now)
      const weeks = selectedTimeframe === '52weeks' ? 52 : 12
      weeksAgo.setDate(weeksAgo.getDate() - (weeks * 7))
      
      return matches.filter(match => {
        if (!match.date) return false
        const matchDate = new Date(match.date)
        return matchDate >= weeksAgo && matchDate <= now
      })
    }
    
    // Handle month selection
    const [year, month] = selectedTimeframe.split('-').map(Number)
    return matches.filter(match => {
      if (!match.date) return false
      const matchDate = new Date(match.date)
      return matchDate.getFullYear() === year && matchDate.getMonth() + 1 === month
    })
  }, [matches, selectedTimeframe])

  // Filter scores by selected timeframe
  const filteredScores = useMemo(() => {
    if (!selectedTimeframe) return scores
    
    // Handle week-based timeframes
    if (selectedTimeframe === '52weeks' || selectedTimeframe === '12weeks') {
      const now = new Date()
      const weeksAgo = new Date(now)
      const weeks = selectedTimeframe === '52weeks' ? 52 : 12
      weeksAgo.setDate(weeksAgo.getDate() - (weeks * 7))
      
      return scores.filter(score => {
        if (!score.createdDate) return false
        const scoreDate = new Date(score.createdDate)
        return scoreDate >= weeksAgo && scoreDate <= now
      })
    }
    
    // Handle month selection
    const [year, month] = selectedTimeframe.split('-').map(Number)
    return scores.filter(score => {
      if (!score.createdDate) return false
      const scoreDate = new Date(score.createdDate)
      return scoreDate.getFullYear() === year && scoreDate.getMonth() + 1 === month
    })
  }, [scores, selectedTimeframe])

  const stats = useMemo(() => {
    const playerStats = {}

    // Initialize all players
    players.forEach(player => {
      playerStats[player] = {
        wins: 0,
        losses: 0,
        matches: 0,
        winRate: 0,
        totalScoreFor: 0,
        totalScoreAgainst: 0,
        gamesWon: 0,
        gamesLost: 0,
        points: 0
      }
    })

    // Calculate points from filtered scores
    filteredScores.forEach(score => {
      if (playerStats[score.playerName]) {
        playerStats[score.playerName].points += score.points
      }
    })

    // Calculate stats from filtered matches
    filteredMatches.forEach(match => {
      const team1GamesWon = match.team1GamesWon || 0
      const team2GamesWon = match.team2GamesWon || 0
      const team1GamesLost = team2GamesWon
      const team2GamesLost = team1GamesWon
      
      match.winners.forEach(winner => {
        if (playerStats[winner]) {
          playerStats[winner].wins++
          playerStats[winner].matches++
          playerStats[winner].totalScoreFor += Math.max(match.team1SetsWon, match.team2SetsWon)
          playerStats[winner].totalScoreAgainst += Math.min(match.team1SetsWon, match.team2SetsWon)
          
          // Add games won/lost based on which team the winner was on
          if (match.team1.includes(winner)) {
            playerStats[winner].gamesWon += team1GamesWon
            playerStats[winner].gamesLost += team1GamesLost
          } else if (match.team2.includes(winner)) {
            playerStats[winner].gamesWon += team2GamesWon
            playerStats[winner].gamesLost += team2GamesLost
          }
        }
      })

      match.losers.forEach(loser => {
        if (playerStats[loser]) {
          playerStats[loser].losses++
          playerStats[loser].matches++
          playerStats[loser].totalScoreFor += Math.min(match.team1SetsWon, match.team2SetsWon)
          playerStats[loser].totalScoreAgainst += Math.max(match.team1SetsWon, match.team2SetsWon)
          
          // Add games won/lost based on which team the loser was on
          if (match.team1.includes(loser)) {
            playerStats[loser].gamesWon += team1GamesWon
            playerStats[loser].gamesLost += team1GamesLost
          } else if (match.team2.includes(loser)) {
            playerStats[loser].gamesWon += team2GamesWon
            playerStats[loser].gamesLost += team2GamesLost
          }
        }
      })
    })

    // Calculate win rates and game differences
    Object.keys(playerStats).forEach(player => {
      const stats = playerStats[player]
      if (stats.matches > 0) {
        stats.winRate = ((stats.wins / stats.matches) * 100).toFixed(1)
      }
      stats.gamesDiff = stats.gamesWon - stats.gamesLost
    })

    // Sort by points (descending), then wins, then matches
    const sortedPlayers = Object.entries(playerStats)
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points
        if (b.wins !== a.wins) return b.wins - a.wins
        if (b.matches !== a.matches) return b.matches - a.matches
        return Number.parseFloat(b.winRate) - Number.parseFloat(a.winRate)
      })

    return {
      totalMatches: filteredMatches.length,
      playerStats: sortedPlayers,
      mostWins: sortedPlayers[0] || null,
      bestWinRate: sortedPlayers.filter(p => p.matches > 0)
        .sort((a, b) => Number.parseFloat(b.winRate) - Number.parseFloat(a.winRate))[0] || null,
      mostMatches: [...sortedPlayers].sort((a, b) => b.matches - a.matches)[0] || null,
      mostPoints: sortedPlayers.filter(p => p.points > 0)[0] || null
    }
  }, [players, filteredMatches, filteredScores])

  const formatMonthLabel = (monthKey) => {
    if (!monthKey) return 'Todos los meses'
    if (monthKey === '52weeks') return 'Últimas 52 semanas'
    if (monthKey === '12weeks') return 'Últimas 12 semanas'
    const [year, month] = monthKey.split('-').map(Number)
    const date = new Date(year, month - 1, 1)
    return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).replace(/^\p{Ll}/u, c => c.toUpperCase())
  }

  const getTimeframeTitle = () => {
    if (!selectedTimeframe) return 'Estadísticas Generales'
    if (selectedTimeframe === '52weeks') return 'Estadísticas - Últimas 52 semanas'
    if (selectedTimeframe === '12weeks') return 'Estadísticas - Últimas 12 semanas'
    return `Estadísticas - ${formatMonthLabel(selectedTimeframe)}`
  }

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <h2 className="card-title" style={{ marginBottom: 0 }}>
            {getTimeframeTitle()}
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label htmlFor="timeframe-selector" style={{ fontWeight: '500', color: 'var(--text)' }}>
              Período:
            </label>
            <select
              id="timeframe-selector"
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value)}
              className="input"
              style={{ minWidth: '220px', padding: '0.5rem 0.75rem', fontSize: '0.95rem' }}
            >
              <option value="">Todos los meses</option>
              <option value="12weeks">Últimas 12 semanas</option>
              <option value="52weeks">Últimas 52 semanas</option>
              {availableMonths.map(month => (
                <option key={month} value={month}>
                  {formatMonthLabel(month)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.totalMatches}</div>
            <div className="stat-label">Total de Partidos</div>
          </div>
          <div className="stat-card">
            <div className="stat-value">{players.length}</div>
            <div className="stat-label">Total de Jugadores</div>
          </div>
          {stats.mostWins && (
            <div className="stat-card">
              <div className="stat-value">{stats.mostWins.wins}</div>
              <div className="stat-label">Más Victorias ({stats.mostWins.name})</div>
            </div>
          )}
          {stats.bestWinRate && (
            <div className="stat-card">
              <div className="stat-value">{stats.bestWinRate.winRate}%</div>
              <div className="stat-label">Mejor Porcentaje ({stats.bestWinRate.name})</div>
            </div>
          )}
          {stats.mostPoints && (
            <div className="stat-card">
              <div className="stat-value">{stats.mostPoints.points}</div>
              <div className="stat-label">Más Puntos ({stats.mostPoints.name})</div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Estadísticas de Jugadores</h2>
        
        {stats.playerStats.length > 0 ? (
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '0 -1rem', padding: '0 1rem' }}>
            <table className="table" style={{ minWidth: '900px' }}>
              <thead>
                <tr>
                  <th>Posición</th>
                  <th>Jugador</th>
                  <th>Puntos</th>
                  <th>Victorias</th>
                  <th>Derrotas</th>
                  <th>Partidos</th>
                  <th>% Victorias</th>
                  <th>Diferencia Games</th>
                </tr>
              </thead>
              <tbody>
                {stats.playerStats.map((player, index) => (
                  <tr key={player.name}>
                    <td>
                      {index === 0 && stats.playerStats[0].points > 0 ? '🥇' :
                       index === 1 && stats.playerStats[1].points > 0 ? '🥈' :
                       index === 2 && stats.playerStats[2].points > 0 ? '🥉' :
                       index + 1}
                    </td>
                    <td style={{ fontWeight: '600' }}>{player.name}</td>
                    <td style={{ 
                      color: 'var(--primary)', 
                      fontWeight: '700',
                      fontSize: '1.1em'
                    }}>
                      {player.points}
                    </td>
                    <td style={{ color: 'var(--success)', fontWeight: '600' }}>{player.wins}</td>
                    <td style={{ color: 'var(--danger)' }}>{player.losses}</td>
                    <td>{player.matches}</td>
                    <td>
                      {player.matches > 0 ? (
                        <span style={{ 
                          color: Number.parseFloat(player.winRate) >= 50 ? 'var(--success)' : 'var(--danger)',
                          fontWeight: '600'
                        }}>
                          {player.winRate}%
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-light)' }}>N/A</span>
                      )}
                    </td>
                    <td style={{ 
                      fontWeight: '600',
                      color: player.gamesDiff > 0 ? 'var(--success)' : player.gamesDiff < 0 ? 'var(--danger)' : 'var(--text)'
                    }}>
                      {player.gamesDiff > 0 ? '+' : ''}{player.gamesDiff}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <p>No hay estadísticas disponibles aún. ¡Registra algunos partidos para ver estadísticas!</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default Statistics

