import { useState, useEffect, useRef } from 'react'
import {
  createTournament,
  generatePairs,
  getRoundDisplayName,
  updateKnockoutBracket,
  isRoundRobinTournament,
  isRoundRobinMultiZone,
  maxRoundRobinZones,
  groupMatchesByRoundLabel
} from '../utils/tournament'
import { saveTournament, updateTournament } from '../utils/storage'

/**
 * Parejas fijas entre las seleccionadas + el resto debe ser par para sortear.
 * @returns {{ ok: true, fixedPairs: string[][], remaining: string[] } | { ok: false, error: string }}
 */
function resolveHybridPairs(rows, selectedPlayers) {
  if (selectedPlayers.length < 4) {
    return { ok: false, error: 'Seleccioná al menos 4 jugadoras para el torneo.' }
  }
  if (selectedPlayers.length % 2 !== 0) {
    return { ok: false, error: 'La cantidad de jugadoras seleccionadas debe ser par.' }
  }
  const sel = new Set(selectedPlayers)
  const fixedPairs = []
  const usedInFixed = new Set()

  for (const row of rows) {
    const { a, b } = row
    if (!a && !b) continue
    if (!a || !b) {
      return {
        ok: false,
        error:
          'Completá las dos jugadoras en cada pareja fija que empezaste, o vaciá la fila (—).'
      }
    }
    if (a === b) {
      return { ok: false, error: 'En cada pareja las jugadoras deben ser distintas.' }
    }
    if (!sel.has(a) || !sel.has(b)) {
      return {
        ok: false,
        error:
          'Las parejas fijas solo pueden incluir jugadoras que estén seleccionadas arriba.'
      }
    }
    if (usedInFixed.has(a) || usedInFixed.has(b)) {
      return { ok: false, error: 'Cada jugadora solo puede aparecer en una pareja fija.' }
    }
    usedInFixed.add(a)
    usedInFixed.add(b)
    fixedPairs.push([a, b].sort((x, y) => x.localeCompare(y)))
  }

  const remaining = selectedPlayers.filter((p) => !usedInFixed.has(p))
  if (remaining.length % 2 !== 0) {
    return {
      ok: false,
      error:
        'Las jugadoras que no están en una pareja fija deben ser en número par, para sortear el resto al azar.'
    }
  }
  return { ok: true, fixedPairs, remaining }
}

function Tournament({
  players,
  matches,
  tournaments,
  onAddMatch,
  onTournamentUpdate
}) {
  const [tournament, setTournament] = useState(null)
  const [config, setConfig] = useState({
    gamesPerSet: 4,
    setsPerMatch: 1,
    minMatchesPerPair: 2,
    format: 'knockout',
    roundRobinZones: 1,
    tiebreakOnly: false,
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
  const [manualPairRows, setManualPairRows] = useState([{ id: 1, a: '', b: '' }])
  const [useFixedPairs, setUseFixedPairs] = useState(false)
  const selectAllCheckboxRef = useRef(null)

  const manualRowsForHybrid = useFixedPairs ? manualPairRows : []

  const allPlayersSelected =
    players.length > 0 && config.selectedPlayers.length === players.length
  const somePlayersSelected =
    config.selectedPlayers.length > 0 && !allPlayersSelected

  useEffect(() => {
    const el = selectAllCheckboxRef.current
    if (el) {
      el.indeterminate = somePlayersSelected
    }
  }, [somePlayersSelected, players.length, config.selectedPlayers.length])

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

  useEffect(() => {
    if (config.format !== 'round_robin') return
    const numPairs = Math.floor(config.selectedPlayers.length / 2)
    const maxZ = maxRoundRobinZones(numPairs)
    const v = getNumericValue(config.roundRobinZones) || 1
    if (v > maxZ) {
      setConfig((c) => ({ ...c, roundRobinZones: maxZ }))
    }
  }, [config.selectedPlayers, config.format])

  const handlePlayerToggle = (player) => {
    const selected = config.selectedPlayers
    if (selected.includes(player)) {
      setConfig({ ...config, selectedPlayers: selected.filter(p => p !== player) })
    } else {
      setConfig({ ...config, selectedPlayers: [...selected, player] })
    }
  }

  const handleSelectAllToggle = () => {
    if (allPlayersSelected) {
      setConfig((c) => ({ ...c, selectedPlayers: [] }))
    } else {
      setConfig((c) => ({ ...c, selectedPlayers: [...players] }))
    }
  }

  const getOptionsForManualSlot = (rowIndex, field) => {
    const row = manualPairRows[rowIndex]
    const usedElsewhere = new Set()
    manualPairRows.forEach((r, j) => {
      if (j === rowIndex) return
      if (r.a) usedElsewhere.add(r.a)
      if (r.b) usedElsewhere.add(r.b)
    })
    return config.selectedPlayers.filter((p) => {
      if (usedElsewhere.has(p) && p !== row[field]) return false
      if (field === 'b' && row.a && p === row.a) return false
      return true
    })
  }

  const updateManualPairRow = (id, field, value) => {
    setManualPairRows((rows) =>
      rows.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    )
  }

  const addManualPairRow = () => {
    setManualPairRows((rows) => {
      const maxId = rows.reduce((m, r) => Math.max(m, r.id), 0)
      return [...rows, { id: maxId + 1, a: '', b: '' }]
    })
  }

  const removeManualPairRow = (id) => {
    setManualPairRows((rows) => (rows.length <= 1 ? rows : rows.filter((r) => r.id !== id)))
  }

  const hybridResolution = resolveHybridPairs(manualRowsForHybrid, config.selectedPlayers)
  const canCreateByRoster = hybridResolution.ok

  const handleCreateTournament = async () => {
    const resolved = resolveHybridPairs(manualRowsForHybrid, config.selectedPlayers)
    if (!resolved.ok) {
      alert(resolved.error)
      return
    }

    const participantList = config.selectedPlayers

    let pairsOverride
    if (resolved.fixedPairs.length === 0) {
      pairsOverride = undefined
    } else {
      const randomPart =
        resolved.remaining.length > 0 ? generatePairs(resolved.remaining) : []
      pairsOverride = [...resolved.fixedPairs, ...randomPart]
    }

    const gamesPerSetNum = getNumericValue(config.gamesPerSet);
    const setsPerMatchNum = config.tiebreakOnly ? 1 : getNumericValue(config.setsPerMatch);
    const minMatchesPerPairNum =
      config.format === 'round_robin' ? 1 : getNumericValue(config.minMatchesPerPair);

    const setsInvalid = !config.tiebreakOnly && setsPerMatchNum < 1;
    const minInvalid = config.format !== 'round_robin' && minMatchesPerPairNum < 1;
    if (gamesPerSetNum < 1 || setsInvalid || minInvalid) {
      const parts = [];
      if (gamesPerSetNum < 1) {
        parts.push(config.tiebreakOnly ? 'objetivo de puntos' : 'juegos por set');
      }
      if (setsInvalid) parts.push('sets por partido');
      if (minInvalid) parts.push('mínimo de partidos por pareja');
      alert(`Por favor ingresa valores válidos (${parts.join(', ')})`);
      return;
    }

    try {
      const numPairs = participantList.length / 2
      const maxZ = maxRoundRobinZones(numPairs)
      const zones = Math.min(Math.max(1, getNumericValue(config.roundRobinZones) || 1), maxZ)

      const newTournament = createTournament(participantList, {
        gamesPerSet: gamesPerSetNum,
        setsPerMatch: setsPerMatchNum,
        minMatchesPerPair: minMatchesPerPairNum,
        format: config.format,
        tiebreakOnly: config.tiebreakOnly,
        ...(config.format === 'round_robin' ? { roundRobinZones: zones } : {}),
        ...(pairsOverride ? { pairsOverride } : {})
      })

      setTournament(newTournament)
      await saveTournament(newTournament)
      if (onTournamentUpdate) {
        await onTournamentUpdate()
      }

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
    
    const updatedKnockoutBracket = tournament.knockoutBracket?.length
      ? updateKnockoutBracket(tournament.knockoutBracket, updatedResults)
      : (tournament.knockoutBracket || [])
    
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
              {config.tiebreakOnly
                ? 'Objetivo de puntos (referencia, ej. 7)'
                : 'Juegos por Set'}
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
                  const fallback = config.tiebreakOnly ? 7 : 4;
                  if (value === '' || Number.parseInt(value, 10) < 1) {
                    setConfig({ ...config, gamesPerSet: fallback });
                  }
                }}
              />
            </label>

            {!config.tiebreakOnly && (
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
            )}

            <label
              className="input-group"
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: '0.75rem',
                cursor: 'pointer'
              }}
            >
              <input
                type="checkbox"
                checked={config.tiebreakOnly}
                onChange={(e) => {
                  const v = e.target.checked;
                  setConfig((c) => {
                    const next = { ...c, tiebreakOnly: v, setsPerMatch: v ? 1 : c.setsPerMatch };
                    if (v && getNumericValue(c.gamesPerSet) === 4) {
                      next.gamesPerSet = 7;
                    }
                    return next;
                  });
                }}
                style={{ marginTop: '0.2rem', width: '18px', height: '18px', flexShrink: 0 }}
              />
              <span>
                <strong>Solo tiebreaks</strong>
                <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                  Cada partido se define con un solo marcador de tiebreak (puntos). Sin sets a juegos.
                </div>
              </span>
            </label>

            {config.format !== 'round_robin' && (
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
            )}

            <fieldset style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '1rem', margin: 0 }}>
              <legend style={{ padding: '0 0.5rem', color: 'var(--text)' }}>Formato del torneo</legend>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', marginBottom: '0.75rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="tournament-format"
                  checked={config.format === 'knockout'}
                  onChange={() => setConfig({ ...config, format: 'knockout' })}
                />
                <span>
                  <strong>Eliminatoria</strong>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                    Grupos (si aplica) y cuadro eliminatorio hasta la final.
                  </div>
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', cursor: 'pointer' }}>
                <input
                  type="radio"
                  name="tournament-format"
                  checked={config.format === 'round_robin'}
                  onChange={() => setConfig({ ...config, format: 'round_robin' })}
                />
                <span>
                  <strong>Todos contra todos</strong>
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                    En cada zona, cada pareja enfrenta a todas las demás de esa zona. Podés usar una sola zona (toda la lista) o varias zonas paralelas. Sin fase eliminatoria; al finalizar hay una campeona por zona (o una sola si hay una zona).
                  </div>
                </span>
              </label>

              {config.format === 'round_robin' && (() => {
                const numPairs = Math.floor(config.selectedPlayers.length / 2)
                const maxZ = maxRoundRobinZones(numPairs)
                return (
                  <label className="input-group" style={{ marginTop: '0.75rem' }}>
                    Número de zonas
                    <input
                      type="number"
                      className="input"
                      min={1}
                      max={maxZ}
                      value={getInputValue(config.roundRobinZones)}
                      onChange={(e) => {
                        const value = e.target.value
                        if (value === '') {
                          setConfig({ ...config, roundRobinZones: '' })
                        } else {
                          const numValue = Number.parseInt(value, 10)
                          if (!Number.isNaN(numValue) && numValue >= 1) {
                            setConfig({ ...config, roundRobinZones: Math.min(numValue, maxZ) })
                          }
                        }
                      }}
                      onBlur={() => {
                        const v = getNumericValue(config.roundRobinZones)
                        const clamped = Math.min(Math.max(1, v || 1), maxZ)
                        setConfig({ ...config, roundRobinZones: clamped })
                      }}
                    />
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-light)', marginTop: '0.35rem' }}>
                      {numPairs < 2
                        ? 'Seleccioná al menos 4 jugadores (2 parejas) para usar zonas.'
                        : `Máximo ${maxZ} (cada zona necesita al menos 2 parejas). Con 1 zona, todas las parejas juegan entre sí.`}
                    </div>
                  </label>
                )
              })()}
            </fieldset>
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--text)' }}>
              Seleccionar jugadoras ({config.selectedPlayers.length} seleccionadas)
            </h3>

            {players.length < 4 ? (
              <div className="alert alert-warning">
                Necesitas al menos 4 jugadores para crear un torneo. Actualmente tienes {players.length} jugadores.
              </div>
            ) : (
              <>
                {config.selectedPlayers.length > 0 && config.selectedPlayers.length % 2 !== 0 ? (
                  <div className="alert alert-warning">
                    El número de jugadores debe ser par para crear parejas. Actualmente{' '}
                    {config.selectedPlayers.length} jugadores seleccionados.
                  </div>
                ) : (
                  <div className="alert alert-info">
                    Elegí quién juega el torneo (mínimo 4, cantidad par). Si activás «Parejas fijas» abajo, podés
                    armar parejas a mano; las demás se sortean al crear.
                  </div>
                )}

                <div className="player-list">
                  <label
                    className={`player-item player-item--select-all ${allPlayersSelected ? 'selected' : ''}`}
                    style={{ cursor: 'pointer' }}
                  >
                    <input
                      ref={selectAllCheckboxRef}
                      type="checkbox"
                      checked={allPlayersSelected}
                      onChange={handleSelectAllToggle}
                    />
                    <span style={{ flex: 1 }}>Seleccionar todas</span>
                  </label>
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

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    marginTop: '1.5rem',
                    marginBottom: useFixedPairs ? '0.75rem' : 0,
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={useFixedPairs}
                    onChange={(e) => setUseFixedPairs(e.target.checked)}
                    style={{ marginTop: '0.2rem', width: '18px', height: '18px', flexShrink: 0 }}
                  />
                  <span>
                    <strong>Parejas fijas (opcional)</strong>
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.25rem' }}>
                      Marcá acá si querés definir parejas a mano; si no, todas se sortean al crear.
                    </div>
                  </span>
                </label>

                {useFixedPairs && (
                  <>
                    <div className="alert alert-info" style={{ marginBottom: '1rem', fontSize: '0.875rem' }}>
                      Las jugadoras de cada pareja tienen que estar seleccionadas arriba. Las que queden sueltas deben
                      ser en número par: esas se emparejan al azar.
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {manualPairRows.map((row, idx) => (
                        <div
                          key={row.id}
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: '0.5rem'
                          }}
                        >
                          <select
                            className="input"
                            aria-label={`Pareja fija ${idx + 1}, jugadora 1`}
                            style={{ flex: '1 1 140px', minWidth: 0 }}
                            value={row.a}
                            onChange={(e) => updateManualPairRow(row.id, 'a', e.target.value)}
                          >
                            <option value="">— Jugadora 1 —</option>
                            {getOptionsForManualSlot(idx, 'a').map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                          <span style={{ fontWeight: '600', color: 'var(--text-light)' }}>&</span>
                          <select
                            className="input"
                            aria-label={`Pareja fija ${idx + 1}, jugadora 2`}
                            style={{ flex: '1 1 140px', minWidth: 0 }}
                            value={row.b}
                            onChange={(e) => updateManualPairRow(row.id, 'b', e.target.value)}
                          >
                            <option value="">— Jugadora 2 —</option>
                            {getOptionsForManualSlot(idx, 'b').map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ fontSize: '0.8125rem' }}
                            onClick={() => removeManualPairRow(row.id)}
                            disabled={manualPairRows.length <= 1}
                          >
                            Quitar fila
                          </button>
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ width: '100%', marginTop: '0.75rem' }}
                      onClick={addManualPairRow}
                    >
                      + Agregar pareja fija
                    </button>
                  </>
                )}
              </>
            )}
          </div>

          <button
            className="btn btn-primary"
            onClick={handleCreateTournament}
            disabled={!canCreateByRoster}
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h2 className="card-title" style={{ margin: 0 }}>🏆 Vista previa del torneo</h2>
            <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: '0.35rem', maxWidth: '36rem' }}>
              Revisá parejas, zonas y partidos. Podés cargar resultados aquí o pasar a <strong>En curso</strong> en la
              pestaña Torneos.
            </div>
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-light)', whiteSpace: 'nowrap' }}>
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
            {isRoundRobinMultiZone(tournament)
              ? 'Liga por zonas'
              : isRoundRobinTournament(tournament)
                ? 'Liga (todos contra todos)'
                : 'Fase de Grupos'}
          </button>
          <button
            className={`btn ${activePhase === 'knockout' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActivePhase('knockout')}
            disabled={isRoundRobinTournament(tournament) || !(tournament.knockoutBracket?.length > 0)}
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
              <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>
                {tournament.config.tiebreakOnly ? 'Objetivo pts (ref.)' : 'Juegos/Set'}
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{tournament.config.gamesPerSet}</div>
            </div>
            {!tournament.config.tiebreakOnly && (
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', marginBottom: '0.25rem' }}>
                  Sets/Partido
                </div>
                <div style={{ fontSize: '1.25rem', fontWeight: '600' }}>{tournament.config.setsPerMatch}</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Group Phase */}
      {activePhase === 'group' && tournament.groupPhase && (
        <div className="card">
          <h2 className="card-title">
            {isRoundRobinMultiZone(tournament)
              ? 'Liga por zonas — todos contra todos en cada zona'
              : isRoundRobinTournament(tournament)
                ? 'Liga — todos contra todos'
                : 'Fase de Grupos'}
          </h2>

          {tournament.groupPhase.map((group, groupIndex) => {
            const roundGroups = isRoundRobinTournament(tournament)
              ? groupMatchesByRoundLabel(group.matches)
              : null
            return (
            <div key={groupIndex} style={{ marginBottom: '2rem' }}>
              <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>
                {isRoundRobinMultiZone(tournament)
                  ? `Zona ${group.groupIndex}`
                  : isRoundRobinTournament(tournament)
                    ? 'Todas las parejas'
                    : `Grupo ${group.groupIndex}`}
              </h3>
              
              <div style={{ marginBottom: '1rem' }}>
                <strong>
                  {isRoundRobinMultiZone(tournament)
                    ? 'Parejas en la zona:'
                    : isRoundRobinTournament(tournament)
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
                            gamesPerSet={tournament.config.gamesPerSet}
                            setsPerMatch={tournament.config.setsPerMatch}
                            tiebreakOnly={Boolean(tournament.config.tiebreakOnly)}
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
                        gamesPerSet={tournament.config.gamesPerSet}
                        setsPerMatch={tournament.config.setsPerMatch}
                        tiebreakOnly={Boolean(tournament.config.tiebreakOnly)}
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
      {activePhase === 'knockout' && tournament.knockoutBracket?.length > 0 && (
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
                      tiebreakOnly={Boolean(tournament.config.tiebreakOnly)}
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
            setUseFixedPairs(false)
            setManualPairRows([{ id: 1, a: '', b: '' }])
            setConfig({
              gamesPerSet: 4,
              setsPerMatch: 1,
              minMatchesPerPair: 2,
              format: 'knockout',
              roundRobinZones: 1,
              tiebreakOnly: false,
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
                  ? `${segmentName(index)} — puntos eq. 1 (obj. ~${gamesPerSet})`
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
                  ? `${segmentName(index)} — puntos eq. 2 (obj. ~${gamesPerSet})`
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

export default Tournament

