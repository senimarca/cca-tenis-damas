import { useState } from 'react'

function PlayerManagement({ players, onAddPlayer, onRemovePlayer }) {
  const [newPlayerName, setNewPlayerName] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (newPlayerName.trim()) {
      onAddPlayer(newPlayerName)
      setNewPlayerName('')
    }
  }

  return (
    <div className="card">
      <h2 className="card-title">Gestionar Jugadores</h2>
      
      <form onSubmit={handleSubmit} className="input-group">
        <label htmlFor="player-name">Agregar Nuevo Jugador</label>
        <div style={{ display: 'flex', gap: '0.5rem', flexDirection: 'column' }} className="add-player-form">
          <input
            id="player-name"
            type="text"
            className="input"
            value={newPlayerName}
            onChange={(e) => setNewPlayerName(e.target.value)}
            placeholder="Ingresa el nombre del jugador"
          />
          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            Agregar
          </button>
        </div>
      </form>

      {players.length > 0 ? (
        <>
          <div style={{ marginTop: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>
              Todos los Jugadores ({players.length})
            </h3>
            <div className="player-list">
              {players.map((player) => (
                <div key={player} className="player-item">
                  <span style={{ fontWeight: 500 }}>{player}</span>
                  {/* <button
                    className="btn btn-danger"
                    onClick={() => onRemovePlayer(player)}
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.875rem' }}
                  >
                    Eliminar
                  </button> */}
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="empty-state">
          <p>No hay jugadores agregados aún. ¡Agrega jugadores para comenzar!</p>
        </div>
      )}
    </div>
  )
}

export default PlayerManagement

