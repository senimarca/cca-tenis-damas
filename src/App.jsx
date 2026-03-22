import { useState, useEffect, useCallback } from 'react'
import PlayerManagement from './components/PlayerManagement'
import PairRandomizer from './components/PairRandomizer'
import MatchResults from './components/MatchResults'
import Statistics from './components/Statistics'
import Tournament from './components/Tournament'
import OngoingTournaments from './components/OngoingTournaments'
import TournamentHistory from './components/TournamentHistory'
import { getPlayers, savePlayers, getMatches, saveMatch, getPairHistory, savePairing, getTournaments } from './utils/storage'
import './App.css'

function App() {
  const [activeTab, setActiveTab] = useState('players')
  const [players, setPlayers] = useState([])
  const [matches, setMatches] = useState([])
  const [pairHistory, setPairHistory] = useState([])
  const [tournaments, setTournaments] = useState([])
  /** Sub-vista dentro de la pestaña Torneos */
  const [tournamentSubTab, setTournamentSubTab] = useState('create')
  const [loading, setLoading] = useState(true)

  const refreshTournaments = useCallback(async () => {
    const list = await getTournaments()
    setTournaments(list)
  }, [])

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

  // Scroll active main tab into view on mobile (solo barra principal)
  useEffect(() => {
    if (!loading) {
      const activeTabElement = document.querySelector('.tabs.main-tabs .tab.active')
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
        </div>
      </header>

      <div className="tabs main-tabs">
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
          className={`tab ${activeTab === 'torneos' ? 'active' : ''}`}
          onClick={() => setActiveTab('torneos')}
        >
          🏆 Torneos
        </button>
        <button
          className={`tab ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >
          📊 Estadísticas
        </button>
      </div>

      {activeTab === 'torneos' && (
        <div className="tabs subtabs" role="tablist" aria-label="Torneos">
          <button
            type="button"
            role="tab"
            aria-selected={tournamentSubTab === 'create'}
            className={`tab ${tournamentSubTab === 'create' ? 'active' : ''}`}
            onClick={() => setTournamentSubTab('create')}
          >
            Crear torneo
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tournamentSubTab === 'ongoing'}
            className={`tab ${tournamentSubTab === 'ongoing' ? 'active' : ''}`}
            onClick={() => setTournamentSubTab('ongoing')}
          >
            En curso
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tournamentSubTab === 'past'}
            className={`tab ${tournamentSubTab === 'past' ? 'active' : ''}`}
            onClick={() => setTournamentSubTab('past')}
          >
            Torneos pasados
          </button>
        </div>
      )}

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

      {activeTab === 'torneos' && tournamentSubTab === 'create' && (
        <Tournament
          players={players}
          matches={matches}
          tournaments={tournaments}
          onAddMatch={handleAddMatch}
          onTournamentUpdate={refreshTournaments}
        />
      )}

      {activeTab === 'torneos' && tournamentSubTab === 'ongoing' && (
        <OngoingTournaments
          players={players}
          matches={matches}
          tournaments={tournaments}
          onAddMatch={handleAddMatch}
          onTournamentUpdate={refreshTournaments}
        />
      )}

      {activeTab === 'torneos' && tournamentSubTab === 'past' && (
        <TournamentHistory
          tournaments={tournaments}
          onTournamentUpdate={refreshTournaments}
        />
      )}

      {activeTab === 'stats' && (
        <Statistics
          players={players}
          matches={matches}
        />
      )}
    </div>
  )
}

export default App

