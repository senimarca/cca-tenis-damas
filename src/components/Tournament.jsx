import { useState, useEffect } from 'react'
import { createTournament, getRoundDisplayName, updateKnockoutBracket } from '../utils/tournament'
import { saveTournament, updateTournament } from '../utils/storage'

function Tournament({ players, matches, tournaments, onAddMatch, onTournamentUpdate }) {
  const [tournament, setTournament] = useState(null)
  const [config, setConfig] = useState({
    gamesPerSet: 4,
    setsPerMatch: 1,
    minMatchesPerPair: 2,
    selectedPlayers: []
  })
  
  // Helper to ensure numeric values for validation
  const getNumericValue = (value) => {
    if (value === '' || value === null || value === undefined) {
      return 0;
    }
    return typeof value === 'number' ? value : Number.parseInt(value, 10) || 0;
  }
  
  // Helper to get string value for input (allows empty string)
  const getInputValue = (value) => {
    if (value === '' || value === null || value === undefined) {
      return '';
    }
    return String(value);
  }
  const [activePhase, setActivePhase] = useState('config') // config, group, knockout
  const [matchResults, setMatchResults] = useState({}) // Store results for tournament matches

  // Load match results when tournament is selected
  useEffect(() => {
    if (tournament) {
      if (tournament.results) {
        setMatchResults(tournament.results)
        // Update knockout bracket with existing results
        if (tournament.knockoutBracket) {
          const updatedBracket = updateKnockoutBracket(
            tournament.knockoutBracket,
            tournament.results
          )
          // Update tournament with updated bracket (only if different)
          const needsUpdate = JSON.stringify(updatedBracket) !== JSON.stringify(tournament.knockoutBracket)
          if (needsUpdate) {
            // Use functional update to avoid dependency issues
            setTournament(prev => ({
              ...prev,
              knockoutBracket: updatedBracket
            }))
          }
        }
      } else {
        setMatchResults({})
      }
    }
  }, [tournament?.id, tournament?.results]) // Depend on ID and results

  const handlePlayerToggle = (player) => {
    const selected = config.selectedPlayers
    if (selected.includes(player)) {
      setConfig({ ...config, selectedPlayers: selected.filter(p => p !== player) })
    } else {
      setConfig({ ...config, selectedPlayers: [...selected, player] })
    }
  }

  const handleCreateTournament = async () => {
    if (config.selectedPlayers.length < 4) {
      alert('Por favor selecciona al menos 4 jugadores para el torneo')
      return
    }

    if (config.selectedPlayers.length % 2 !== 0) {
      alert('El número de jugadores debe ser par para crear parejas. Por favor selecciona un número par de jugadores.')
      return
    }

    const gamesPerSetNum = getNumericValue(config.gamesPerSet);
    const setsPerMatchNum = getNumericValue(config.setsPerMatch);
    const minMatchesPerPairNum = getNumericValue(config.minMatchesPerPair);
    
    if (gamesPerSetNum < 1 || setsPerMatchNum < 1 || minMatchesPerPairNum < 1) {
      alert('Por favor ingresa valores válidos para juegos por set, sets por partido y mínimo de partidos por pareja')
      return
    }

    try {
      const newTournament = createTournament(config.selectedPlayers, {
        gamesPerSet: gamesPerSetNum,
        setsPerMatch: setsPerMatchNum,
        minMatchesPerPair: minMatchesPerPairNum
      })

      setTournament(newTournament)
      await saveTournament(newTournament)
      onTournamentUpdate()
      
      // Set active phase based on tournament structure
      if (newTournament.structure.hasGroupPhase) {
        setActivePhase('group')
      } else {
        setActivePhase('knockout')
      }
    } catch (error) {
      alert(error.message || 'Error creating tournament')
    }
  }

  const handleMatchResult = async (matchId, result, matchMetadata = null) => {
    // Find the match to get its phase/round information
    let tournamentPhase = null;
    let tournamentRound = null;
    
    // Check knockout bracket for match metadata
    if (tournament.knockoutBracket) {
      for (const round of tournament.knockoutBracket) {
        const match = round.matches.find(m => m.id === matchId);
        if (match) {
          tournamentPhase = match.phase || round.round;
          tournamentRound = match.round || round.round;
          break;
        }
      }
    }
    
    // Check group phase for match metadata
    if (!tournamentPhase && tournament.groupPhase) {
      for (const group of tournament.groupPhase) {
        const match = group.matches.find(m => m.id === matchId);
        if (match) {
          tournamentPhase = match.phase || 'Group';
          tournamentRound = match.round || `Group ${group.groupIndex}`;
          break;
        }
      }
    }
    
    // Save match result with tournament phase info
    await onAddMatch(result, true, { phase: tournamentPhase, round: tournamentRound })
    
    // Update tournament match results
    const updatedResults = {
      ...matchResults,
      [matchId]: result
    }
    setMatchResults(updatedResults)
    
    // Update knockout bracket with winners from previous rounds
    const updatedKnockoutBracket = updateKnockoutBracket(
      tournament.knockoutBracket,
      updatedResults
    )
    
    // Update tournament with results
    const updatedTournament = {
      ...tournament,
      results: updatedResults,
      knockoutBracket: updatedKnockoutBracket
    }
    setTournament(updatedTournament)
    await updateTournament(updatedTournament)
    onTournamentUpdate()
  }

  const getTotalMatches = () => {
    if (!tournament) return 0
    
    let total = 0
    
    // Group phase matches
    if (tournament.groupPhase) {
      tournament.groupPhase.forEach(group => {
        total += group.matches.length
      })
    }
    
    // Knockout matches
    if (tournament.knockoutBracket) {
      tournament.knockoutBracket.forEach(round => {
        total += round.matches.length
      })
    }
    
    return total
  }

  const getCompletedMatches = () => {
    return Object.keys(matchResults).length
  }

  if (!tournament) {
    // Configuration phase
    return (
      <div className="card">
        <h2 className="card-title">🏆 Crear Torneo</h2>
        
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>Configuración del Torneo</h3>
          
          <div style={{ display: 'grid', gap: '1rem', marginBottom: '1.5rem' }}>
            <label className="input-group">
              Juegos por Set
              <input
                type="number"
                className="input"
                min="1"
                value={getInputValue(config.gamesPerSet)}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    setConfig({ ...config, gamesPerSet: '' });
                  } else {
                    const numValue = Number.parseInt(value, 10);
                    if (!Number.isNaN(numValue) && numValue > 0) {
                      setConfig({ ...config, gamesPerSet: numValue });
                    }
                  }
                }}
                onBlur={(e) => {
                  const value = e.target.value;
                  if (value === '' || Number.parseInt(value, 10) < 1) {
                    setConfig({ ...config, gamesPerSet: 4 });
                  }
                }}
              />
            </label>
            
            <label className="input-group">
              Sets por Partido
              <input
                type="number"
                className="input"
                min="1"
                value={getInputValue(config.setsPerMatch)}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    setConfig({ ...config, setsPerMatch: '' });
                  } else {
                    const numValue = Number.parseInt(value, 10);
                    if (!Number.isNaN(numValue) && numValue > 0) {
                      setConfig({ ...config, setsPerMatch: numValue });
                    }
                  }
                }}
                onBlur={(e) => {
                  const value = e.target.value;
                  if (value === '' || Number.parseInt(value, 10) < 1) {
                    setConfig({ ...config, setsPerMatch: 1 });
                  }
                }}
              />
            </label>
            
            <label className="input-group">
              Mínimo de Partidos por Pareja
              <input
                type="number"
                className="input"
                min="1"
                value={getInputValue(config.minMatchesPerPair)}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    setConfig({ ...config, minMatchesPerPair: '' });
                  } else {
                    const numValue = Number.parseInt(value, 10);
                    if (!Number.isNaN(numValue) && numValue > 0) {
                      setConfig({ ...config, minMatchesPerPair: numValue });
                    }
                  }
                }}
                onBlur={(e) => {
                  const value = e.target.value;
                  if (value === '' || Number.parseInt(value, 10) < 1) {
                    setConfig({ ...config, minMatchesPerPair: 2 });
                  }
                }}
              />
            </label>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>
              Seleccionar Jugadores ({config.selectedPlayers.length} seleccionados)
            </h3>
            
            {players.length < 4 ? (
              <div className="alert alert-warning">
                Necesitas al menos 4 jugadores para crear un torneo. Actualmente tienes {players.length} jugadores.
              </div>
            ) : (
              <>
                {config.selectedPlayers.length > 0 && config.selectedPlayers.length % 2 !== 0 ? (
                  <div className="alert alert-warning">
                    El número de jugadores debe ser par para crear parejas. Actualmente {config.selectedPlayers.length} jugadores seleccionados.
                  </div>
                ) : (
                  <div className="alert alert-info">
                    Selecciona los jugadores que participarán en el torneo (mínimo 4, debe ser número par)
                  </div>
                )}
                
                <div className="player-list">
                  {players.map((player) => {
                    const isSelected = config.selectedPlayers.includes(player)
                    return (
                      <div
                        key={player}
                        className={`player-item ${isSelected ? 'selected' : ''}`}
                        onClick={() => handlePlayerToggle(player)}
                        style={{ cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handlePlayerToggle(player)}
                        />
                        <label style={{ cursor: 'pointer', flex: 1 }}>
                          {player}
                        </label>
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          <button
            className="btn btn-primary"
            onClick={handleCreateTournament}
            disabled={config.selectedPlayers.length < 4 || config.selectedPlayers.length % 2 !== 0}
            style={{ width: '100%' }}
          >
            🏆 Crear Torneo
          </button>
        </div>
      </div>
    )
  }

  // Tournament display phase
  const numPairs = tournament.pairs.length
  const totalMatches = getTotalMatches()
  const completedMatches = getCompletedMatches()

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="card-title" style={{ margin: 0 }}>🏆 Torneo</h2>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
            {completedMatches} / {totalMatches} partidos completados
          </div>
        </div>

        <div style={{ 
          display: 'flex', 
          gap: '0.5rem', 
          marginBottom: '1.5rem',
          flexWrap: 'wrap'
        }}>
          <button
            className={`btn ${activePhase === 'group' && tournament.structure.hasGroupPhase ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => tournament.structure.hasGroupPhase && setActivePhase('group')}
            disabled={!tournament.structure.hasGroupPhase}
          >
            Fase de Grupos
          </button>
          <button
            className={`btn ${activePhase === 'knockout' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActivePhase('knockout')}
          >
            Fase Eliminatoria
          </button>
        </div>

        <div style={{ 
          background: 'var(--bg)', 
          padding: '1rem', 
          borderRadius: '8px',
          marginBottom: '1rem'
        }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Jugadores</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{config.selectedPlayers.length}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Parejas</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{numPairs}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Juegos/Set</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{tournament.config.gamesPerSet}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Sets/Partido</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{tournament.config.setsPerMatch}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Group Phase */}
      {activePhase === 'group' && tournament.groupPhase && (
        <div className="card">
          <h2 className="card-title">Fase de Grupos</h2>
          
          {tournament.groupPhase.map((group, groupIndex) => (
            <div key={groupIndex} style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>
                Grupo {group.groupIndex}
              </h3>
              
              <div style={{ marginBottom: '1rem' }}>
                <strong>Parejas en el Grupo:</strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.5rem' }}>
                  {group.pairs.map((pair, idx) => (
                    <span key={idx} style={{ 
                      background: 'var(--bg)', 
                      padding: '0.5rem 1rem', 
                      borderRadius: '6px',
                      fontSize: '0.875rem'
                    }}>
                      {pair.join(' & ')}
                    </span>
                  ))}
                </div>
              </div>

              <div style={{ display: 'grid', gap: '1rem' }}>
                {group.matches.map((match) => {
                  const result = matchResults[match.id]
                  return (
                    <MatchCard
                      key={match.id}
                      match={match}
                      result={result}
                      gamesPerSet={tournament.config.gamesPerSet}
                      setsPerMatch={tournament.config.setsPerMatch}
                      onResult={(matchId, result) => handleMatchResult(matchId, result, match)}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Knockout Phase */}
      {activePhase === 'knockout' && (
        <div className="card">
          <h2 className="card-title">Knockout Stage</h2>
          
          {tournament.knockoutBracket.map((round, roundIndex) => (
            <div key={roundIndex} style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1rem', color: 'var(--secondary)' }}>
                {getRoundDisplayName(round.round)}
              </h3>
              
              <div style={{ display: 'grid', gap: '1rem' }}>
                {round.matches.map((match) => {
                  const result = matchResults[match.id]
                  return (
                    <MatchCard
                      key={match.id}
                      match={match}
                      result={result}
                      gamesPerSet={tournament.config.gamesPerSet}
                      setsPerMatch={tournament.config.setsPerMatch}
                      onResult={(matchId, result) => handleMatchResult(matchId, result, match)}
                      isKnockout={true}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <button
          className="btn btn-secondary"
          onClick={() => {
            setTournament(null)
            setActivePhase('config')
            setMatchResults({})
            setConfig({
              gamesPerSet: 4,
              setsPerMatch: 1,
              minMatchesPerPair: 2,
              selectedPlayers: []
            })
          }}
          style={{ width: '100%' }}
        >
          Crear Nuevo Torneo
        </button>
      </div>
    </div>
  )
}

// Match Card Component
function MatchCard({ match, result, gamesPerSet, setsPerMatch, onResult, isKnockout = false }) {
  const [sets, setSets] = useState(
    result?.sets || Array(setsPerMatch).fill(null).map(() => ({ team1Score: '', team2Score: '' }))
  )
  const [showForm, setShowForm] = useState(!result)

  const updateSet = (index, field, value) => {
    const newSets = [...sets]
    newSets[index][field] = value
    setSets(newSets)
  }

  const handleSubmit = (e) => {
    e.preventDefault()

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

    const setsData = sets.map(set => ({
      team1Score: parseInt(set.team1Score),
      team2Score: parseInt(set.team2Score)
    }))

    let team1SetsWon = 0
    let team2SetsWon = 0
    setsData.forEach(set => {
      if (set.team1Score > set.team2Score) {
        team1SetsWon++
      } else {
        team2SetsWon++
      }
    })

    const totalTeam1Score = setsData.reduce((sum, set) => sum + set.team1Score, 0)
    const totalTeam2Score = setsData.reduce((sum, set) => sum + set.team2Score, 0)

    const winningTeam = team1SetsWon > team2SetsWon ? match.team1 : match.team2
    const losingTeam = team1SetsWon > team2SetsWon ? match.team2 : match.team1

    const matchResult = {
      team1: match.team1,
      team2: match.team2,
      sets: setsData,
      team1SetsWon,
      team2SetsWon,
      team1Score: totalTeam1Score,
      team2Score: totalTeam2Score,
      winners: winningTeam,
      losers: losingTeam
    }

    onResult(match.id, matchResult)
    setShowForm(false)
  }

  if (result) {
    return (
      <div style={{
        background: 'var(--bg)',
        padding: '1rem',
        borderRadius: '8px',
        border: '2px solid var(--success)'
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1rem', alignItems: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
              {match.team1?.join(' & ') || 'Pendiente'}
            </div>
            {result.sets && (
              <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
                {result.sets.map((set, idx) => (
                  <div key={idx}>Set {idx + 1}: {set.team1Score} - {set.team2Score}</div>
                ))}
              </div>
            )}
          </div>
          
          <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '1.25rem' }}>
            VS
          </div>
          
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontWeight: '600', marginBottom: '0.5rem' }}>
              {match.team2?.join(' & ') || 'Pendiente'}
            </div>
            {result.sets && (
              <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
                {result.sets.map((set, idx) => (
                  <div key={idx}>Set {idx + 1}: {set.team2Score} - {set.team1Score}</div>
                ))}
              </div>
            )}
          </div>
        </div>
        
        <div style={{ 
          marginTop: '1rem', 
          paddingTop: '1rem', 
          borderTop: '1px solid var(--border)',
          textAlign: 'center'
        }}>
          <strong style={{ color: 'var(--success)' }}>
            Ganadores: {result.winners.join(' & ')}
          </strong>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
            Total: {result.team1Score} - {result.team2Score} ({result.team1SetsWon}-{result.team2SetsWon} sets)
          </div>
        </div>
      </div>
    )
  }

  if (!showForm) {
    return (
      <div style={{
        background: 'var(--bg)',
        padding: '1rem',
        borderRadius: '8px',
        border: '1px solid var(--border)'
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1rem', alignItems: 'center' }}>
          <div style={{ textAlign: 'center', fontWeight: '600' }}>
            {match.team1?.join(' & ') || 'Pendiente'}
          </div>
          <div style={{ textAlign: 'center', fontWeight: 'bold' }}>VS</div>
          <div style={{ textAlign: 'center', fontWeight: '600' }}>
            {match.team2?.join(' & ') || 'Pendiente'}
          </div>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setShowForm(true)}
          style={{ width: '100%', marginTop: '1rem' }}
        >
          Registrar Resultado
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} style={{
      background: 'var(--bg)',
      padding: '1rem',
      borderRadius: '8px',
      border: '1px solid var(--border)'
    }}>
      <div style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '1rem', alignItems: 'center' }}>
          <div style={{ textAlign: 'center', fontWeight: '600' }}>
            {match.team1?.join(' & ') || 'Pendiente'}
          </div>
          <div style={{ textAlign: 'center', fontWeight: 'bold' }}>VS</div>
          <div style={{ textAlign: 'center', fontWeight: '600' }}>
            {match.team2?.join(' & ') || 'Pendiente'}
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        {sets.map((set, index) => (
          <div key={index} style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            gap: '0.75rem',
            alignItems: 'center',
            marginBottom: '0.75rem'
          }}>
            <input
              type="number"
              className="input"
              placeholder={`Set ${index + 1} - Equipo 1`}
              value={set.team1Score}
              onChange={(e) => updateSet(index, 'team1Score', e.target.value)}
              min="0"
              required
            />
            <span style={{ textAlign: 'center', fontWeight: 'bold' }}>-</span>
            <input
              type="number"
              className="input"
              placeholder={`Set ${index + 1} - Equipo 2`}
              value={set.team2Score}
              onChange={(e) => updateSet(index, 'team2Score', e.target.value)}
              min="0"
              required
            />
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <button type="submit" className="btn btn-success" style={{ flex: 1 }}>
          Guardar Resultado
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setShowForm(false)}
        >
          Cancelar
        </button>
      </div>
    </form>
  )
}

export default Tournament

