import { useState, useEffect } from 'react'
import {
  getRoundDisplayName,
  updateKnockoutBracket,
  isRoundRobinTournament,
  isRoundRobinMultiZone,
  getRoundRobinWinnerPair,
  getRoundRobinZoneWinners,
  groupMatchesByRoundLabel
} from '../utils/tournament'
import {
  updateTournament,
  deleteTournament,
  saveRoundRobinChampionBonusScores
} from '../utils/storage'

function OngoingTournaments({
  players,
  matches,
  tournaments,
  onAddMatch,
  onTournamentUpdate
}) {
  const [selectedTournament, setSelectedTournament] = useState(null)
  const [matchResults, setMatchResults] = useState({})

  // Filter ongoing tournaments (pending or in_progress)
  const ongoingTournaments = tournaments.filter(t => 
    t.status === 'pending' || t.status === 'in_progress'
  )

  // Load match results when tournament is selected and update bracket
  useEffect(() => {
    if (selectedTournament) {
      if (selectedTournament.results) {
        setMatchResults(selectedTournament.results)
        // Update knockout bracket with existing results
        if (selectedTournament.knockoutBracket) {
          const updatedBracket = updateKnockoutBracket(
            selectedTournament.knockoutBracket,
            selectedTournament.results
          )
          // Update tournament with updated bracket if different
          const needsUpdate = JSON.stringify(updatedBracket) !== JSON.stringify(selectedTournament.knockoutBracket)
          if (needsUpdate) {
            setSelectedTournament(prev => ({
              ...prev,
              knockoutBracket: updatedBracket
            }))
          }
        }
      } else {
        setMatchResults({})
      }
    }
  }, [selectedTournament?.id, selectedTournament?.results])

  const handleTournamentSelect = (tournament) => {
    setSelectedTournament(tournament)
  }

  const handleMatchResult = async (matchId, result, matchMetadata = null) => {
    // Find the match to get its phase/round information
    let tournamentPhase = null;
    let tournamentRound = null;
    
    // Check knockout bracket for match metadata
    if (selectedTournament.knockoutBracket) {
      for (const round of selectedTournament.knockoutBracket) {
        const match = round.matches.find(m => m.id === matchId);
        if (match) {
          tournamentPhase = match.phase || round.round;
          tournamentRound = match.round || round.round;
          break;
        }
      }
    }
    
    // Check group phase for match metadata
    if (!tournamentPhase && selectedTournament.groupPhase) {
      for (const group of selectedTournament.groupPhase) {
        const match = group.matches.find(m => m.id === matchId);
        if (match) {
          tournamentPhase = match.phase || 'Group';
          tournamentRound = match.round || `Group ${group.groupIndex}`;
          break;
        }
      }
    }
    
    // Save match result (tournament match) with tournament phase info
    await onAddMatch(result, true, { phase: tournamentPhase, round: tournamentRound })
    
    // Update tournament match results
    const updatedResults = {
      ...matchResults,
      [matchId]: result
    }
    setMatchResults(updatedResults)
    
    const updatedKnockoutBracket = selectedTournament.knockoutBracket?.length
      ? updateKnockoutBracket(selectedTournament.knockoutBracket, updatedResults)
      : (selectedTournament.knockoutBracket || [])
    
    // Update tournament with results and set status to in_progress
    const updatedTournament = {
      ...selectedTournament,
      results: updatedResults,
      knockoutBracket: updatedKnockoutBracket,
      status: 'in_progress'
    }
    setSelectedTournament(updatedTournament)
    await updateTournament(updatedTournament)
    onTournamentUpdate()
  }

  const handleFinishTournament = async () => {
    if (!selectedTournament) return

    const allResults = { ...selectedTournament.results, ...matchResults }
    let winnerPair = null

    let zoneWinnersForConfig = null

    if (isRoundRobinTournament(selectedTournament)) {
      const zoneCount =
        selectedTournament.structure?.numZones ??
        selectedTournament.groupPhase?.length ??
        1

      if (zoneCount <= 1) {
        winnerPair = getRoundRobinWinnerPair(
          selectedTournament.pairs,
          selectedTournament.groupPhase,
          allResults
        )
        if (!winnerPair) {
          alert('No se puede finalizar el torneo: faltan resultados para calcular la tabla')
          return
        }
      } else {
        const zoneWinners = getRoundRobinZoneWinners(
          selectedTournament.groupPhase,
          allResults
        )
        if (zoneWinners.length < zoneCount) {
          alert(
            'No se puede finalizar el torneo: faltan resultados en alguna zona para definir campeonas'
          )
          return
        }
        winnerPair = null
        zoneWinnersForConfig = zoneWinners
      }
    } else {
      const finalRound = selectedTournament.knockoutBracket?.find(r => r.round === 'Final')
      const finalMatch = finalRound?.matches[0]
      const finalResult = finalMatch ? allResults[finalMatch.id] : null

      if (!finalResult || !finalResult.winners) {
        alert('No se puede finalizar el torneo: El partido final no ha sido completado')
        return
      }
      winnerPair = finalResult.winners
    }

    const confirmed = window.confirm('¿Estás seguro de que quieres finalizar este torneo? Esto lo marcará como completado.')
    if (!confirmed) return

    const nextConfig = { ...selectedTournament.config }
    if (zoneWinnersForConfig) {
      nextConfig.roundRobinZoneChampions = zoneWinnersForConfig
    } else {
      delete nextConfig.roundRobinZoneChampions
    }

    const updatedTournament = {
      ...selectedTournament,
      status: 'completed',
      winner: winnerPair,
      config: nextConfig
    }

    await updateTournament(updatedTournament)

    if (isRoundRobinTournament(updatedTournament)) {
      const championPairs =
        nextConfig.roundRobinZoneChampions?.length > 0
          ? nextConfig.roundRobinZoneChampions
          : winnerPair?.length === 2
            ? [winnerPair]
            : []
      if (championPairs.length > 0) {
        await saveRoundRobinChampionBonusScores(updatedTournament.id, championPairs)
      }
    }
    setSelectedTournament(null)
    setMatchResults({})
    onTournamentUpdate()
  }

  const handleDeleteTournament = async (tournamentId, tournamentName = 'este torneo') => {
    const confirmed = window.confirm(`¿Estás seguro de que quieres eliminar ${tournamentName}? Esta acción no se puede deshacer.`)
    if (!confirmed) return

    try {
      await deleteTournament(tournamentId)
      if (selectedTournament && selectedTournament.id === tournamentId) {
        setSelectedTournament(null)
        setMatchResults({})
      }
      onTournamentUpdate()
    } catch (error) {
      alert('Error al eliminar el torneo: ' + (error.message || 'Error desconocido'))
    }
  }

  const getTotalMatches = (tournament) => {
    if (!tournament) return 0
    
    let total = 0
    
    if (tournament.groupPhase) {
      tournament.groupPhase.forEach(group => {
        total += group.matches.length
      })
    }
    
    if (tournament.knockoutBracket) {
      tournament.knockoutBracket.forEach(round => {
        total += round.matches.length
      })
    }
    
    return total
  }

  const getCompletedMatches = (tournament) => {
    if (!tournament || !tournament.results) return 0
    return Object.keys(tournament.results).length
  }

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  if (ongoingTournaments.length === 0) {
    return (
      <div className="card">
        <h2 className="card-title">⚡ Torneos en Curso</h2>
        <div className="empty-state">
          <p>No hay torneos en curso. ¡Crea un nuevo torneo para comenzar!</p>
        </div>
      </div>
    )
  }

  if (!selectedTournament) {
    return (
      <div>
        <div className="card">
          <h2 className="card-title">⚡ Torneos en Curso ({ongoingTournaments.length})</h2>
          
          <div style={{ display: 'grid', gap: '1rem' }}>
            {ongoingTournaments.map((tournament) => {
              const totalMatches = getTotalMatches(tournament)
              const completedMatches = getCompletedMatches(tournament)
              
              return (
                <div
                  key={tournament.id}
                  className="card"
                  style={{ border: '2px solid var(--primary)' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div 
                      style={{ flex: 1, cursor: 'pointer' }}
                      onClick={() => handleTournamentSelect(tournament)}
                    >
                      <h3 style={{ margin: 0, marginBottom: '0.5rem' }}>
                        Torneo - {formatDate(tournament.date)}
                      </h3>
                      <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
                        {tournament.config.players.length} jugadores • {tournament.pairs.length} parejas
                        {isRoundRobinMultiZone(tournament)
                          ? ` • Liga por zonas (${tournament.structure?.numZones ?? tournament.groupPhase?.length ?? '?'} zonas)`
                          : isRoundRobinTournament(tournament)
                            ? ' • Liga (todos contra todos)'
                            : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', marginRight: '1rem' }}>
                      <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>
                        {completedMatches} / {totalMatches}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>
                        partidos
                      </div>
                    </div>
                    <button
                      className="btn btn-danger"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteTournament(tournament.id, `torneo del ${formatDate(tournament.date)}`)
                      }}
                      style={{ minWidth: 'auto', padding: '0.5rem 1rem' }}
                      title="Eliminar torneo"
                    >
                      🗑️
                    </button>
                  </div>
                  <div 
                    style={{ 
                      marginTop: '1rem', 
                      paddingTop: '1rem', 
                      borderTop: '1px solid var(--border)',
                      fontSize: '0.875rem',
                      color: 'var(--text-light)',
                      cursor: 'pointer'
                    }}
                    onClick={() => handleTournamentSelect(tournament)}
                  >
                    Haz clic para ver y continuar el torneo
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  // Tournament view
  const totalMatches = getTotalMatches(selectedTournament)
  const completedMatches = getCompletedMatches(selectedTournament)
  const activePhase = selectedTournament.structure.hasGroupPhase ? 'group' : 'knockout'

  return (
    <div>
      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>⚡ Torneo en Curso</h2>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
              Creado: {formatDate(selectedTournament.date)}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              className="btn btn-danger"
              onClick={() => handleDeleteTournament(selectedTournament.id, `torneo del ${formatDate(selectedTournament.date)}`)}
            >
              🗑️ Eliminar
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => {
                setSelectedTournament(null)
                setMatchResults({})
              }}
            >
              ← Volver a la Lista
            </button>
          </div>
        </div>

        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '1.5rem',
          padding: '1rem',
          background: 'var(--bg)',
          borderRadius: '8px'
        }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
            Progreso: {completedMatches} / {totalMatches} partidos completados
          </div>
          <button
            className="btn btn-success"
            onClick={handleFinishTournament}
            disabled={completedMatches < totalMatches}
          >
            ✅ Finalizar Torneo
          </button>
        </div>

        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
          gap: '1rem',
          marginBottom: '1rem'
        }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Jugadores</div>
            <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedTournament.config.players.length}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Parejas</div>
            <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedTournament.pairs.length}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>
              {selectedTournament.config.tiebreakOnly ? 'Objetivo pts (ref.)' : 'Juegos/Set'}
            </div>
            <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedTournament.config.gamesPerSet}</div>
          </div>
          {!selectedTournament.config.tiebreakOnly && (
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>
                Sets/Partido
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{selectedTournament.config.setsPerMatch}</div>
            </div>
          )}
        </div>
      </div>

      {/* Group Phase */}
      {activePhase === 'group' && selectedTournament.groupPhase && (
        <div className="card">
          <h2 className="card-title">
            {isRoundRobinMultiZone(selectedTournament)
              ? 'Liga por zonas — todos contra todos en cada zona'
              : isRoundRobinTournament(selectedTournament)
                ? 'Liga — todos contra todos'
                : 'Fase de Grupos'}
          </h2>

          {selectedTournament.groupPhase.map((group, groupIndex) => {
            const roundGroups = isRoundRobinTournament(selectedTournament)
              ? groupMatchesByRoundLabel(group.matches)
              : null
            return (
              <div key={groupIndex} style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>
                {isRoundRobinMultiZone(selectedTournament)
                  ? `Zona ${group.groupIndex}`
                  : isRoundRobinTournament(selectedTournament)
                    ? 'Todas las parejas'
                    : `Grupo ${group.groupIndex}`}
              </h3>

              <div style={{ marginBottom: '1rem' }}>
                <strong>
                  {isRoundRobinMultiZone(selectedTournament)
                    ? 'Parejas en la zona:'
                    : isRoundRobinTournament(selectedTournament)
                      ? 'Parejas:'
                      : 'Parejas en el Grupo:'}
                </strong>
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

              {roundGroups ? (
                roundGroups.map(({ label, matches: roundMatches }, ri) => (
                  <div
                    key={`${groupIndex}-${ri}-${label}`}
                    style={{ marginBottom: ri < roundGroups.length - 1 ? '1.5rem' : 0 }}
                  >
                    <h4
                      style={{
                        marginBottom: '0.75rem',
                        fontSize: '0.9375rem',
                        fontWeight: '600',
                        color: 'var(--secondary)'
                      }}
                    >
                      {label || 'Rondas'}
                    </h4>
                    <div style={{ display: 'grid', gap: '1rem' }}>
                      {roundMatches.map((match) => {
                        const result = matchResults[match.id]
                        return (
                          <MatchCard
                            key={match.id}
                            match={match}
                            result={result}
                            gamesPerSet={selectedTournament.config.gamesPerSet}
                            setsPerMatch={selectedTournament.config.setsPerMatch}
                            tiebreakOnly={Boolean(selectedTournament.config.tiebreakOnly)}
                            onResult={(matchId, result) => handleMatchResult(matchId, result, match)}
                          />
                        )
                      })}
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {group.matches.map((match) => {
                    const result = matchResults[match.id]
                    return (
                      <MatchCard
                        key={match.id}
                        match={match}
                        result={result}
                        gamesPerSet={selectedTournament.config.gamesPerSet}
                        setsPerMatch={selectedTournament.config.setsPerMatch}
                        tiebreakOnly={Boolean(selectedTournament.config.tiebreakOnly)}
                        onResult={(matchId, result) => handleMatchResult(matchId, result, match)}
                      />
                    )
                  })}
                </div>
              )}
              </div>
            )
          })}
        </div>
      )}

      {/* Knockout Phase */}
      {selectedTournament.knockoutBracket?.length > 0 && (
        <div className="card">
          <h2 className="card-title">Fase Eliminatoria</h2>

          {selectedTournament.knockoutBracket.map((round, roundIndex) => (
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
                      gamesPerSet={selectedTournament.config.gamesPerSet}
                      setsPerMatch={selectedTournament.config.setsPerMatch}
                      tiebreakOnly={Boolean(selectedTournament.config.tiebreakOnly)}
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
    </div>
  )
}

// Match Card Component (reused from Tournament.jsx)
function MatchCard({
  match,
  result,
  gamesPerSet,
  setsPerMatch,
  onResult,
  isKnockout = false,
  tiebreakOnly = false
}) {
  const segmentName = (i) => (tiebreakOnly ? `Tiebreak ${i + 1}` : `Set ${i + 1}`)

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

    for (let i = 0; i < sets.length; i++) {
      const set = sets[i]
      if (!set.team1Score || !set.team2Score) {
        alert(
          `Por favor ingresa todas las puntuaciones (falta ${segmentName(i)}${tiebreakOnly ? ' (puntos)' : ''})`
        )
        return
      }
      if (set.team1Score === set.team2Score) {
        alert(
          `${segmentName(i)} no puede ser empate${tiebreakOnly ? ' en puntos' : ''}. Ingresá puntuaciones distintas.`
        )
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
                  <div key={idx}>
                    {segmentName(idx)}: {set.team1Score} - {set.team2Score}
                    {tiebreakOnly ? ' pts' : ''}
                  </div>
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
                  <div key={idx}>
                    {segmentName(idx)}: {set.team2Score} - {set.team1Score}
                    {tiebreakOnly ? ' pts' : ''}
                  </div>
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
            {tiebreakOnly ? (
              <>
                Puntos totales: {result.team1Score} - {result.team2Score} (
                {result.team1SetsWon}-{result.team2SetsWon} tiebreaks)
              </>
            ) : (
              <>
                Total: {result.team1Score} - {result.team2Score} ({result.team1SetsWon}-{result.team2SetsWon}{' '}
                sets)
              </>
            )}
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
              placeholder={
                tiebreakOnly
                  ? `${segmentName(index)} — Equipo 1`
                  : `Set ${index + 1} - Equipo 1`
              }
              value={set.team1Score}
              onChange={(e) => updateSet(index, 'team1Score', e.target.value)}
              min="0"
              required
            />
            <span style={{ textAlign: 'center', fontWeight: 'bold' }}>-</span>
            <input
              type="number"
              className="input"
              placeholder={
                tiebreakOnly
                  ? `${segmentName(index)} — Equipo 2`
                  : `Set ${index + 1} - Equipo 2`
              }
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

export default OngoingTournaments

