import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import Tournament from '../Tournament'

const DB_ID = '11111111-2222-3333-4444-555555555555'
const { updates } = vi.hoisted(() => ({ updates: [] }))

// Minimal Supabase stand-in: the database, not the app, assigns the tournament id
vi.mock('../../lib/supabase', () => ({
  supabase: {
    from: () => ({
      insert: () => {
        const response = { data: { id: DB_ID }, error: null }
        return {
          select: () => ({ single: async () => response }),
          then: (resolve) => resolve({ error: null })
        }
      },
      update: (row) => ({
        eq: async (_column, id) => {
          updates.push({ id, row })
          return { error: null }
        }
      })
    })
  }
}))

describe('Tournament preview', () => {
  it('saves results to the tournament that was just created', async () => {
    render(
      <Tournament
        players={['Ana', 'Bea', 'Carla', 'Dani']}
        onAddMatch={vi.fn()}
        onTournamentUpdate={vi.fn()}
      />
    )
    fireEvent.click(screen.getByRole('radio', { name: /Todos contra todos/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: /Seleccionar todas/ }))
    fireEvent.click(screen.getByRole('button', { name: /Crear Torneo/ }))

    await screen.findByRole('button', { name: 'Guardar Resultado' })
    const [first, second] = screen.getAllByRole('spinbutton')
    fireEvent.change(first, { target: { value: '4' } })
    fireEvent.change(second, { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar Resultado' }))

    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0].id).toBe(DB_ID)
    expect(Object.keys(updates[0].row.results)).toHaveLength(1)
  })
})
