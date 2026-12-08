import { useState } from 'react'
import {
  getRoundDisplayName,
  isRoundRobinTournament,
  isRoundRobinMultiZone
} from '../utils/tournament'
import { isDrawResult } from '../utils/scoreCalculation'

function formatTournamentChampions(tournament) {
  const joint = tournament.config?.roundRobinChampionsByZone
  if (Array.isArray(joint) && joint.length > 0) {
    return joint
      .map((zone, i) => {
        const names = zone.map((pair) => pair.join(' & ')).join(' y ')
        return joint.length > 1 ? `Zona ${i + 1}: ${names}` : names
      })
      .join(' · ')
  }
  const champs = tournament.config?.roundRobinZoneChampions
  if (Array.isArray(champs) && champs.length > 0) {
    return champs.map((pair, i) => `Zona ${i + 1}: ${pair.join(' & ')}`).join(' · ')
  }
  return tournament.winner?.join(' & ') || 'N/A'
}
import { deleteTournament } from '../utils/storage'

function TournamentHistory({ tournaments, onTournamentUpdate }) {
  const [selectedTournament, setSelectedTournament] = useState(null)
  const [showDetails, setShowDetails] = useState(false)

  // Filter completed tournaments
  const completedTournaments = tournaments.filter(t => t.status === 'completed')

  const formatDate = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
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

  const handleViewDetails = (tournament) => {
    setSelectedTournament(tournament)
    setShowDetails(true)
  }

  const handleDeleteTournament = async (tournamentId, tournamentName = 'este torneo') => {
    const confirmed = window.confirm(`¿Estás seguro de que quieres eliminar ${tournamentName}? Esta acción no se puede deshacer.`)
    if (!confirmed) return

    try {
      await deleteTournament(tournamentId)
      if (selectedTournament && selectedTournament.id === tournamentId) {
        setSelectedTournament(null)
        setShowDetails(false)
      }
      if (onTournamentUpdate) {
        onTournamentUpdate()
      }
    } catch (error) {
      alert('Error al eliminar el torneo: ' + (error.message || 'Error desconocido'))
    }
  }

  if (completedTournaments.length === 0) {
    return (
      <div className="card">
        <h2 className="card-title">📜 Torneos pasados</h2>
        <div className="empty-state">
          <p>No hay torneos completados aún. ¡Finaliza un torneo para verlo aquí!</p>
        </div>
      </div>
    )
  }

  if (showDetails && selectedTournament) {
    return (
      <div>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h2 className="card-title" style={{ margin: 0 }}>📜 Detalles del Torneo</h2>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                Completado: {formatDate(selectedTournament.date)}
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
                  setShowDetails(false)
                  setSelectedTournament(null)
                }}
              >
                ← Volver a torneos pasados
              </button>
            </div>
          </div>

          <div style={{ 
            background: 'linear-gradient(135deg, var(--success) 0%, #059669 100%)',
            color: 'white',
            padding: '1.5rem',
            borderRadius: '12px',
            marginBottom: '1.5rem',
            textAlign: 'center'
          }}>
            <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>
              {isRoundRobinMultiZone(selectedTournament)
                ? '🏆 Campeonas por zona'
                : isRoundRobinTournament(selectedTournament)
                  ? '🏆 Campeonas (mejor tabla en liga)'
                  : '🏆 Campeones del Torneo'}
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: '600' }}>
              {formatTournamentChampions(selectedTournament)}
            </div>
          </div>

          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', 
            gap: '1rem',
            marginBottom: '1.5rem'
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
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>Total Partidos</div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{getTotalMatches(selectedTournament)}</div>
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

        {/* Group Phase Results */}
        {selectedTournament.groupPhase && (
          <div className="card">
            <h2 className="card-title">
              {isRoundRobinMultiZone(selectedTournament)
                ? 'Resultados — liga por zonas'
                : isRoundRobinTournament(selectedTournament)
                  ? 'Resultados — todos contra todos'
                  : 'Resultados de la Fase de Grupos'}
            </h2>

            {selectedTournament.groupPhase.map((group, groupIndex) => (
              <div key={groupIndex} style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>
                  {isRoundRobinMultiZone(selectedTournament)
                    ? `Zona ${group.groupIndex}`
                    : isRoundRobinTournament(selectedTournament)
                      ? 'Todas las parejas'
                      : `Grupo ${group.groupIndex}`}
                </h3>
                
                <div style={{ display: 'grid', gap: '1rem' }}>
                  {group.matches.map((match) => {
                    const result = selectedTournament.results?.[match.id]
                    return (
                      <MatchResultCard
                        key={match.id}
                        match={match}
                        result={result}
                        tiebreakOnly={Boolean(selectedTournament.config?.tiebreakOnly)}
                      />
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Knockout Phase Results */}
        {selectedTournament.knockoutBracket?.length > 0 && (
          <div className="card">
            <h2 className="card-title">Resultados de la Fase Eliminatoria</h2>

            {selectedTournament.knockoutBracket.map((round, roundIndex) => (
              <div key={roundIndex} style={{ marginBottom: '2rem' }}>
                <h3 style={{ marginBottom: '1rem', color: 'var(--secondary)' }}>
                  {getRoundDisplayName(round.round)}
                </h3>

                <div style={{ display: 'grid', gap: '1rem' }}>
                  {round.matches.map((match) => {
                    const result = selectedTournament.results?.[match.id]
                    return (
                      <MatchResultCard
                        key={match.id}
                        match={match}
                        result={result}
                        tiebreakOnly={Boolean(selectedTournament.config?.tiebreakOnly)}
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

  return (
    <div>
      <div className="card">
        <h2 className="card-title">📜 Torneos pasados ({completedTournaments.length})</h2>
        
        <div style={{ display: 'grid', gap: '1rem' }}>
          {completedTournaments.map((tournament) => {
            const totalMatches = getTotalMatches(tournament)
            const completedMatches = tournament.results ? Object.keys(tournament.results).length : 0
            
            return (
              <div
                key={tournament.id}
                className="card"
                style={{ border: '2px solid var(--success)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <h3 style={{ margin: 0, marginBottom: '0.5rem' }}>
                      Torneo - {formatDate(tournament.date)}
                    </h3>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
                      {tournament.config.players.length} jugadores • {tournament.pairs.length} parejas • {completedMatches} partidos
                      {tournament.config?.tiebreakOnly ? ' • Solo tiebreaks' : ''}
                      {isRoundRobinMultiZone(tournament)
                        ? ` • Liga (${tournament.structure?.numZones ?? tournament.groupPhase?.length ?? '?'} zonas)`
                        : isRoundRobinTournament(tournament)
                          ? ' • Liga'
                          : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ 
                      background: 'linear-gradient(135deg, var(--success) 0%, #059669 100%)',
                      color: 'white',
                      padding: '0.75rem 1.5rem',
                      borderRadius: '8px',
                      fontSize: '0.875rem',
                      fontWeight: '600'
                    }}>
                      🏆 {formatTournamentChampions(tournament)}
                    </div>
                  </div>
                </div>
                
                <div style={{ 
                  paddingTop: '1rem', 
                  borderTop: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-light)' }}>
                    Completado: {formatDate(tournament.date)}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      className="btn btn-danger"
                      onClick={() => handleDeleteTournament(tournament.id, `torneo del ${formatDate(tournament.date)}`)}
                      style={{ minWidth: 'auto', padding: '0.5rem 1rem' }}
                      title="Eliminar torneo"
                    >
                      🗑️
                    </button>
                    <button
                      className="btn btn-primary"
                      onClick={() => handleViewDetails(tournament)}
                    >
                      Ver Detalles
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// Match Result Card Component
function MatchResultCard({ match, result, tiebreakOnly = false }) {
  const segmentName = (i) => (tiebreakOnly ? `Tiebreak ${i + 1}` : `Set ${i + 1}`)

  if (!result) {
    return (
      <div style={{
        background: 'var(--bg)',
        padding: '1rem',
        borderRadius: '8px',
        border: '1px solid var(--border)',
        opacity: 0.6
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
        <div style={{ textAlign: 'center', marginTop: '0.5rem', fontSize: '0.875rem', color: 'var(--text-light)' }}>
          No se registró resultado
        </div>
      </div>
    )
  }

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
          {isDrawResult(result) ? 'Empate' : `Ganadores: ${result.winners.join(' & ')}`}
        </strong>
        <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
          {tiebreakOnly ? (
            <>
              Puntos totales: {result.team1Score} - {result.team2Score} (
              {result.team1SetsWon}-{result.team2SetsWon} tiebreaks)
            </>
          ) : (
            <>
              Total: {result.team1Score} - {result.team2Score} ({result.team1SetsWon}-{result.team2SetsWon} sets)
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default TournamentHistory

