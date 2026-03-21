import { useState, useEffect } from 'react'
import PlayerManagement from './components/PlayerManagement'
import PairRandomizer from './components/PairRandomizer'
import MatchResults from './components/MatchResults'
import Statistics from './components/Statistics'
import Tournament from './components/Tournament'
import OngoingTournaments from './components/OngoingTournaments'
import TournamentHistory from './components/TournamentHistory'
import { getPlayers, savePlayers, getMatches, saveMatch, getPairHistory, savePairing, getTournaments } from './utils/storage'
import ccaImage from './assets/cca.png'
import './App.css'

function App() {
  const [activeTab, setActiveTab] = useState('players')
  const [players, setPlayers] = useState([])
  const [matches, setMatches] = useState([])
  const [pairHistory, setPairHistory] = useState([])
  const [tournaments, setTournaments] = useState([])
  const [loading, setLoading] = useState(true)

  // Load data on mount
  useEffect(() => {
    const loadData = async () => {
      setLoading(true)
      try {
        const [savedPlayers, savedMatches, savedHistory, savedTournaments] = await Promise.all([
          getPlayers(),
          getMatches(),
          getPairHistory(),
          getTournaments()
        ])
        
        setPlayers(savedPlayers)
        setMatches(savedMatches)
        setPairHistory(savedHistory)
        setTournaments(savedTournaments)
      } catch (error) {
        console.error('Error loading data:', error)
      } finally {
        setLoading(false)
      }
    }
    
    loadData()
  }, [])

  // Save players whenever they change (but not on initial load)
  useEffect(() => {
    if (!loading) {
      savePlayers(players)
    }
  }, [players, loading])

  // Scroll active tab into view on mobile
  useEffect(() => {
    if (!loading) {
      const activeTabElement = document.querySelector('.tab.active')
      if (activeTabElement) {
        activeTabElement.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center'
        })
      }
    }
  }, [activeTab, loading])

  const handleAddPlayer = (name) => {
    if (name.trim() && !players.includes(name.trim())) {
      setPlayers([...players, name.trim()])
    }
  }

  const handleRemovePlayer = (name) => {
    setPlayers(players.filter(p => p !== name))
  }

  const handleAddMatch = async (match, isTournament = false, tournamentMetadata = null) => {
    const newMatch = {
      id: Date.now(),
      ...match,
      date: new Date().toISOString()
    }
    
    // Save to Supabase immediately (this will also save the pairing)
    await saveMatch(newMatch, isTournament, tournamentMetadata)
    
    // Reload matches and pair history to get the latest data
    const [updatedMatches, updatedHistory] = await Promise.all([
      getMatches(),
      getPairHistory()
    ])
    setMatches(updatedMatches)
    setPairHistory(updatedHistory)
  }

  const handleAddPairing = async (pairs) => {
    // Save to Supabase/localStorage immediately
    await savePairing(pairs)
    
    // Reload pair history to get the latest data
    const updatedHistory = await getPairHistory()
    setPairHistory(updatedHistory)
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-content">
          <img src={ccaImage} alt="Club de Campo Armenia" className="loading-image" />
          <p className="loading-text">Cargando...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container">
      <header className="header">
        <div className="header-content">
          <div className="header-text">
            <h1>🎾 CCA Tenis Damas</h1>
            <p>Club de Campo Armenia</p>
          </div>
          <img src={ccaImage} alt="Club de Campo Armenia" className="header-image" />
        </div>
      </header>

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'players' ? 'active' : ''}`}
          onClick={() => setActiveTab('players')}
        >
          👥 Jugadores
        </button>
        <button
          className={`tab ${activeTab === 'randomize' ? 'active' : ''}`}
          onClick={() => setActiveTab('randomize')}
        >
          🎲 Generar Parejas
        </button>
        <button
          className={`tab ${activeTab === 'matches' ? 'active' : ''}`}
          onClick={() => setActiveTab('matches')}
        >
          📝 Resultados
        </button>
        <button
          className={`tab ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >
          📊 Estadísticas
        </button>
        <button
          className={`tab ${activeTab === 'tournament' ? 'active' : ''}`}
          onClick={() => setActiveTab('tournament')}
        >
          🏆 Crear Torneo
        </button>
        <button
          className={`tab ${activeTab === 'ongoing-tournaments' ? 'active' : ''}`}
          onClick={() => setActiveTab('ongoing-tournaments')}
        >
          ⚡ En Curso
        </button>
        <button
          className={`tab ${activeTab === 'tournament-history' ? 'active' : ''}`}
          onClick={() => setActiveTab('tournament-history')}
        >
          📜 Historial
        </button>
      </div>

      {activeTab === 'players' && (
        <PlayerManagement
          players={players}
          onAddPlayer={handleAddPlayer}
          onRemovePlayer={handleRemovePlayer}
        />
      )}

      {activeTab === 'randomize' && (
        <PairRandomizer
          players={players}
          pairHistory={pairHistory}
          onAddPairing={handleAddPairing}
        />
      )}

      {activeTab === 'matches' && (
        <MatchResults
          players={players}
          matches={matches}
          onAddMatch={handleAddMatch}
        />
      )}

      {activeTab === 'stats' && (
        <Statistics
          players={players}
          matches={matches}
        />
      )}

      {activeTab === 'tournament' && (
        <Tournament
          players={players}
          matches={matches}
          tournaments={tournaments}
          onAddMatch={handleAddMatch}
          onTournamentUpdate={() => {
            getTournaments().then(setTournaments)
          }}
        />
      )}

      {activeTab === 'ongoing-tournaments' && (
        <OngoingTournaments
          players={players}
          matches={matches}
          tournaments={tournaments}
          onAddMatch={handleAddMatch}
          onTournamentUpdate={() => {
            getTournaments().then(setTournaments)
          }}
        />
      )}

      {activeTab === 'tournament-history' && (
        <TournamentHistory
          tournaments={tournaments}
          onTournamentUpdate={() => {
            getTournaments().then(setTournaments)
          }}
        />
      )}
    </div>
  )
}

export default App

