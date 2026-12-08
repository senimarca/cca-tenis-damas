import { useState } from 'react'
import { isDrawResult } from '../utils/scoreCalculation'

function MatchResults({ players, matches, onAddMatch }) {
  const [team1Player1, setTeam1Player1] = useState('')
  const [team1Player2, setTeam1Player2] = useState('')
  const [team2Player1, setTeam2Player1] = useState('')
  const [team2Player2, setTeam2Player2] = useState('')
  const [sets, setSets] = useState([{ team1Score: '', team2Score: '' }])

  const addSet = () => {
    setSets([...sets, { team1Score: '', team2Score: '' }])
  }

  const removeSet = (index) => {
    if (sets.length > 1) {
      setSets(sets.filter((_, i) => i !== index))
    }
  }

  const updateSet = (index, field, value) => {
    const newSets = [...sets]
    newSets[index][field] = value
    setSets(newSets)
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    // Validation
    if (!team1Player1 || !team1Player2 || !team2Player1 || !team2Player2) {
      alert('Por favor selecciona todos los jugadores para ambos equipos')
      return
    }

    if (team1Player1 === team1Player2 || team1Player1 === team2Player1 || 
        team1Player1 === team2Player2 || team1Player2 === team2Player1 ||
        team1Player2 === team2Player2 || team2Player1 === team2Player2) {
      alert('Cada jugador solo puede estar en un equipo')
      return
    }

    // Validate all sets
    for (let i = 0; i < sets.length; i++) {
      const set = sets[i]
      if (!set.team1Score || !set.team2Score) {
        alert(`Por favor ingresa las puntuaciones de todos los sets (Falta la puntuación del Set ${i + 1})`)
        return
      }
      if (set.team1Score === set.team2Score) {
        alert(`El Set ${i + 1} no puede ser un empate. Por favor ingresa puntuaciones diferentes.`)
        return
      }
    }

    const team1 = [team1Player1, team1Player2].sort()
    const team2 = [team2Player1, team2Player2].sort()

    // Calculate overall winner based on sets won
    let team1SetsWon = 0
    let team2SetsWon = 0
    let team1GamesWon = 0
    let team2GamesWon = 0
    const setsData = sets.map(set => {
      const team1Score = parseInt(set.team1Score)
      const team2Score = parseInt(set.team2Score)
      team1GamesWon += team1Score
      team2GamesWon += team2Score
      if (team1Score > team2Score) {
        team1SetsWon++
      } else {
        team2SetsWon++
      }
      return { team1Score, team2Score }
    })

    const overallWinner = team1SetsWon > team2SetsWon ? 'team1' : 'team2'
    const winningPlayers = overallWinner === 'team1' ? team1 : team2
    const losingPlayers = overallWinner === 'team1' ? team2 : team1

    onAddMatch({
      team1,
      team2,
      sets: setsData,
      team1SetsWon,
      team2SetsWon,
      team1GamesWon,
      team2GamesWon,
      winners: winningPlayers,
      losers: losingPlayers
    })

    // Reset form
    setTeam1Player1('')
    setTeam1Player2('')
    setTeam2Player1('')
    setTeam2Player2('')
    setSets([{ team1Score: '', team2Score: '' }])
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div>
      <div className="card">
        <h2 className="card-title">Registrar Resultado del Partido</h2>
        
        <form onSubmit={handleSubmit} className="match-form">
          {/* Player Selection Section */}
          <div style={{ 
            background: 'var(--bg)', 
            padding: '1rem', 
            borderRadius: '8px', 
            marginBottom: '1rem',
            border: '2px solid var(--border)'
          }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text)', fontSize: '1.1rem' }}>
              Seleccionar Jugadores
            </h3>
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: '1fr', 
              gap: '1rem'
            }} className="player-selection-grid">
              <div>
                <div style={{ 
                  fontWeight: '600', 
                  marginBottom: '0.5rem', 
                  color: 'var(--primary)',
                  fontSize: '0.9rem'
                }}>
                  Equipo 1
                </div>
                <label className="input-group" style={{ marginBottom: '0.75rem' }}>
                  Jugador 1
                  <select
                    className="input"
                    value={team1Player1}
                    onChange={(e) => setTeam1Player1(e.target.value)}
                    required
                  >
                    <option value="">Seleccionar jugador</option>
                    {players.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="input-group">
                  Jugador 2
                  <select
                    className="input"
                    value={team1Player2}
                    onChange={(e) => setTeam1Player2(e.target.value)}
                    required
                  >
                    <option value="">Seleccionar jugador</option>
                    {players.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
              
              <div style={{ 
                textAlign: 'center', 
                fontWeight: 'bold', 
                fontSize: '1.25rem',
                color: 'var(--text-light)',
                padding: '0.5rem 0'
              }}>
                VS
              </div>
              
              <div>
                <div style={{ 
                  fontWeight: '600', 
                  marginBottom: '0.5rem', 
                  color: 'var(--secondary)',
                  fontSize: '0.9rem'
                }}>
                  Equipo 2
                </div>
                <label className="input-group" style={{ marginBottom: '0.75rem' }}>
                  Jugador 1
                  <select
                    className="input"
                    value={team2Player1}
                    onChange={(e) => setTeam2Player1(e.target.value)}
                    required
                  >
                    <option value="">Seleccionar jugador</option>
                    {players.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label className="input-group">
                  Jugador 2
                  <select
                    className="input"
                    value={team2Player2}
                    onChange={(e) => setTeam2Player2(e.target.value)}
                    required
                  >
                    <option value="">Seleccionar jugador</option>
                    {players.map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* Scores Section */}
          <div style={{ 
            background: 'var(--bg)', 
            padding: '1rem', 
            borderRadius: '8px',
            border: '2px solid var(--border)'
          }}>
            <div style={{ 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              marginBottom: '1rem',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}>
              <h3 style={{ color: 'var(--text)', fontSize: '1.1rem', margin: 0 }}>
                Puntuaciones de Sets
              </h3>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={addSet}
                style={{ padding: '0.625rem 1rem', fontSize: '0.875rem', minHeight: 'auto' }}
              >
                + Agregar Set
              </button>
            </div>
            
            {sets.map((set, index) => (
              <div 
                key={index} 
                style={{ 
                  display: 'grid', 
                  gridTemplateColumns: '1fr auto 1fr', 
                  gap: '0.75rem', 
                  alignItems: 'end',
                  marginBottom: '1rem',
                  padding: '1rem',
                  background: 'white',
                  borderRadius: '8px',
                  border: '1px solid var(--border)',
                  position: 'relative'
                }}
              >
                <div>
                  <label className="input-group" style={{ marginBottom: 0 }}>
                    <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem', fontWeight: '500' }}>
                      Set {index + 1} - Equipo 1
                    </div>
                    <input
                      type="number"
                      className="input"
                      value={set.team1Score}
                      onChange={(e) => updateSet(index, 'team1Score', e.target.value)}
                      min="0"
                      required
                      style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: '600', padding: '0.875rem' }}
                    />
                  </label>
                </div>
                
                <div style={{ 
                  textAlign: 'center', 
                  fontWeight: 'bold', 
                  fontSize: '1.25rem',
                  color: 'var(--text-light)',
                  paddingBottom: '1.5rem'
                }}>
                  -
                </div>
                
                <div>
                  <label className="input-group" style={{ marginBottom: 0 }}>
                    <div style={{ fontSize: '0.875rem', marginBottom: '0.5rem', fontWeight: '500' }}>
                      Set {index + 1} - Equipo 2
                    </div>
                    <input
                      type="number"
                      className="input"
                      value={set.team2Score}
                      onChange={(e) => updateSet(index, 'team2Score', e.target.value)}
                      min="0"
                      required
                      style={{ textAlign: 'center', fontSize: '1.1rem', fontWeight: '600', padding: '0.875rem' }}
                    />
                  </label>
                </div>
                
                {sets.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => removeSet(index)}
                    style={{ 
                      position: 'absolute',
                      top: '0.5rem',
                      right: '0.5rem',
                      padding: '0.5rem',
                      fontSize: '0.875rem',
                      minWidth: 'auto',
                      minHeight: 'auto',
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Eliminar set"
                  >
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>

          <button type="submit" className="btn btn-success" style={{ width: '100%', marginTop: '1.5rem' }}>
            ✅ Registrar Partido
          </button>
        </form>
      </div>

      <div className="card">
        <h2 className="card-title">Historial de Partidos ({matches.length})</h2>
        
        {matches.length > 0 ? (
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '0 -1rem', padding: '0 1rem' }}>
            <table className="table" style={{ minWidth: '800px' }}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Equipo 1</th>
                  <th>Puntuación</th>
                  <th>Equipo 2</th>
                  <th>Ganadores</th>
                </tr>
              </thead>
              <tbody>
                {matches.slice().reverse().map((match) => (
                  <tr key={match.id}>
                    <td>{formatDate(match.date)}</td>
                    <td>{match.team1[0] || ''} & {match.team1[1] || ''}</td>
                    <td>
                      {match.sets ? (
                        <div>
                          {match.sets.map((set, idx) => (
                            <div key={idx} style={{ marginBottom: '0.25rem' }}>
                              <strong>Set {idx + 1}:</strong> {set.team1Score} - {set.team2Score}
                            </div>
                          ))}
                          <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
                            <strong>Final: {match.team1SetsWon}-{match.team2SetsWon}</strong>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <strong>Final: {match.team1SetsWon}-{match.team2SetsWon}</strong>
                        </div>
                      )}
                    </td>
                    <td>{match.team2[0] || ''} & {match.team2[1] || ''}</td>
                    <td style={{ color: 'var(--success)', fontWeight: '600' }}>
                      {isDrawResult(match) ? 'Empate' : `${match.winners[0] || ''} & ${match.winners[1] || ''}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <p>No hay partidos registrados aún. ¡Registra tu primer partido arriba!</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default MatchResults

