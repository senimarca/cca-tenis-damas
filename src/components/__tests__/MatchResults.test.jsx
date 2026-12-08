import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import MatchResults from '../MatchResults'

const players = ['Ana', 'Bea', 'Carla', 'Dani']

function submit(scores) {
  const onAddMatch = vi.fn()
  const { container } = render(
    <MatchResults players={players} matches={[]} onAddMatch={onAddMatch} />
  )
  screen.getAllByRole('combobox').forEach((select, i) => {
    fireEvent.change(select, { target: { value: players[i] } })
  })
  scores.slice(1).forEach(() => fireEvent.click(screen.getByText('+ Agregar Set')))
  const inputs = screen.getAllByRole('spinbutton')
  scores.flat().forEach((score, i) => {
    fireEvent.change(inputs[i], { target: { value: String(score) } })
  })
  fireEvent.submit(container.querySelector('form'))
  return onAddMatch.mock.calls[0][0]
}

describe('MatchResults form', () => {
  afterEach(cleanup)

  it('saves a tied set as a draw', () => {
    expect(submit([[3, 3]])).toMatchObject({
      winners: [], losers: [], team1GamesWon: 3, team2GamesWon: 3
    })
  })

  it('saves split sets as a draw', () => {
    expect(submit([[6, 2], [3, 6]])).toMatchObject({
      winners: [], losers: [], team1SetsWon: 1, team2SetsWon: 1, team1GamesWon: 9, team2GamesWon: 8
    })
  })

  it('still records a winner', () => {
    expect(submit([[6, 2]])).toMatchObject({ winners: ['Ana', 'Bea'], losers: ['Carla', 'Dani'] })
  })
})
