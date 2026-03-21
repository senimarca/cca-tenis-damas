import { useState } from 'react'
import { generatePairs } from '../utils/pairing'
import { getPairHistoryPerPlayer } from '../utils/storage'

function PairRandomizer({ players, pairHistory, onAddPairing }) {
  const [selectedPlayers, setSelectedPlayers] = useState([])
  const [pairingResult, setPairingResult] = useState(null)

  const togglePlayer = (player) => {
    if (selectedPlayers.includes(player)) {
      setSelectedPlayers(selectedPlayers.filter(p => p !== player))
    } else {
      setSelectedPlayers([...selectedPlayers, player])
    }
  }

  const handleRandomize = async () => {
    if (selectedPlayers.length < 4) {
      alert('Por favor selecciona al menos 4 jugadores')
      return
    }
    
    if (selectedPlayers.length % 2 !== 0) {
      alert('El número de jugadores debe ser par (4, 6, 8, etc.)')
      return
    }

    try {
      const result = await generatePairs(selectedPlayers, getPairHistoryPerPlayer)
      setPairingResult(result)
      
      // Note: Pairing is now saved when the match result is saved, not here
    } catch (error) {
      alert(error.message)
    }
  }

  const canRandomize = selectedPlayers.length >= 4 && selectedPlayers.length % 2 === 0

  return (
    <div className="card">
      <h2 className="card-title">Generar Parejas y Partidos</h2>
      
      {players.length < 4 ? (
        <div className="alert alert-warning">
          Necesitas al menos 4 jugadores para crear parejas. Actualmente tienes {players.length} jugadores.
        </div>
      ) : (
        <>
          <div className="alert alert-info">
            Selecciona un número par de jugadores (mínimo 4) que están jugando hoy ({selectedPlayers.length} seleccionados)
            {selectedPlayers.length > 0 && selectedPlayers.length % 2 !== 0 && (
              <div style={{ marginTop: '0.5rem', color: 'var(--danger)', fontWeight: '600' }}>
                ⚠️ El número de jugadores debe ser par
              </div>
            )}
          </div>

          <div className="player-list">
            {players.map((player) => {
              const isSelected = selectedPlayers.includes(player)
              return (
                <div
                  key={player}
                  className={`player-item ${isSelected ? 'selected' : ''}`}
                  onClick={() => togglePlayer(player)}
                  style={{ cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => togglePlayer(player)}
                    disabled={false}
                  />
                  <label style={{ cursor: 'pointer', flex: 1 }}>
                    {player}
                  </label>
                </div>
              )
            })}
          </div>

          <button
            className="btn btn-primary"
            onClick={handleRandomize}
            disabled={!canRandomize}
            style={{ width: '100%', marginTop: '1rem' }}
          >
            🎲 Generar Parejas y Partido Aleatorios
          </button>

          {pairingResult && (
            <div>
              {pairingResult.matchups.length === 0 && (
                <div style={{ marginTop: '2rem' }}>
                  <div className="pairs-container">
                    {pairingResult.pairs.map((pair, index) => (
                      <div key={index} className="pair-card">
                        <h3>Pareja {index + 1}</h3>
                        <div className="players">{pair[0]}</div>
                        <div className="vs">&</div>
                        <div className="players">{pair[1]}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {pairingResult.matchups.length > 0 && (
                <div style={{ marginTop: '2rem' }}>
                  <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>
                    Partidos Organizados
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    {pairingResult.matchups.map((matchup, index) => (
                      <div
                        key={index}
                        style={{ 
                          background: 'linear-gradient(135deg, var(--success) 0%, #059669 100%)',
                          color: 'white',
                          padding: '2rem',
                          borderRadius: '12px',
                          textAlign: 'center',
                          boxShadow: 'var(--shadow-lg)'
                        }}
                      >
                        <div style={{ fontSize: '0.875rem', opacity: 0.9, marginBottom: '0.5rem' }}>
                          Partido {index + 1}
                        </div>
                        <div style={{ fontSize: '1.5rem', fontWeight: '600', marginBottom: '1rem' }}>
                          {matchup.pair1.join(' & ')}
                        </div>
                        <div style={{ fontSize: '1.25rem', marginBottom: '1rem', opacity: 0.9 }}>
                          VS
                        </div>
                        <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>
                          {matchup.pair2.join(' & ')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {pairingResult.pendingPair && (
                <div style={{ marginTop: '2rem' }}>
                  <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>
                    Pareja Pendiente
                  </h3>
                  <div style={{ 
                    background: 'linear-gradient(135deg, var(--warning) 0%, #d97706 100%)',
                    color: 'white',
                    padding: '2rem',
                    borderRadius: '12px',
                    textAlign: 'center',
                    boxShadow: 'var(--shadow-lg)'
                  }}>
                    <div style={{ fontSize: '1.25rem', marginBottom: '0.5rem', opacity: 0.9 }}>
                      Esperando para el próximo partido
                    </div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '600' }}>
                      {pairingResult.pendingPair.join(' & ')}
                    </div>
                  </div>
                </div>
              )}
              
              <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setPairingResult(null)
                    setSelectedPlayers([])
                  }}
                >
                  Limpiar y Empezar Nuevo
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default PairRandomizer

