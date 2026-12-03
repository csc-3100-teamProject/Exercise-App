import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ProgressPage from './ProgressPage'

jest.mock('../apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const workout = {
    id: 'w1',
    name: 'Leg day',
    date: '2026-11-18',
    category: 'Strength',
    completed: true,
    durationMin: 30,
    exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 100 }],
}

beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 10, 18, 12) })
})

afterEach(() => {
    cleanup()
    jest.useRealTimers()
})

// Monthly progress
test('Testing an empty month has no completed workouts', () => {
    render(<ProgressPage />)

    expect(screen.getByText('November 2026')).toBeTruthy()
    expect(screen.getByText('No completed workouts in this month.')).toBeTruthy()
    expect(screen.getByText('No duration recorded')).toBeTruthy()
    expect(screen.getByRole('button', { name: /next/i }).disabled).toBe(true)
})

test('Testing monthly totals include only completed workouts through today', () => {
    const cardio = {
        ...workout, id: 'w2', name: 'Easy ride', category: 'Cardio',
        durationMin: 45, exercises: [],
    }
    const planned = { ...workout, id: 'w3', name: 'Planned', completed: false }
    const future = { ...workout, id: 'w4', name: 'Future', date: '2026-11-19' }
    const october = { ...workout, id: 'w5', name: 'Last month', date: '2026-10-31' }

    render(<ProgressPage workouts={[workout, cardio, planned, future, october]} />)

    const summary = within(screen.getByRole('region', { name: 'Monthly training summary' }))
    expect(summary.getByText('Workouts').nextElementSibling.textContent).toBe('2')
    expect(summary.getByText('+1 vs last month')).toBeTruthy()
    // 75 minutes this month against 30 minutes in October.
    expect(summary.getByText('Training time').nextElementSibling.textContent).toBe('1.3h')
    expect(summary.getByText('+150% vs last month')).toBeTruthy()
    expect(summary.getByText('Total volume').nextElementSibling.textContent).toBe('2.4k')

    const recent = within(screen.getByRole('region', { name: 'Completed workouts' }))
    expect(recent.getAllByRole('listitem')).toHaveLength(2)
    expect(recent.getByText('Leg day')).toBeTruthy()
    expect(recent.getByText('Easy ride')).toBeTruthy()
})

test('Testing changing months shows the selected month’s workouts', () => {
    const october = { ...workout, id: 'w2', name: 'October run', date: '2026-10-31' }
    render(<ProgressPage workouts={[workout, october]} />)

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))
    expect(screen.getByText('October 2026')).toBeTruthy()
    expect(screen.getByText('October run')).toBeTruthy()
    expect(screen.queryByText('Leg day')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'This month' }))
    expect(screen.getByText('November 2026')).toBeTruthy()
    expect(screen.getByText('Leg day')).toBeTruthy()
})

// Completed workout details
test('Testing best lifts keep the highest weight for the same exercise', () => {
    const previous = {
        ...workout, id: 'w2', date: '2026-11-15',
        exercises: [{ name: 'squat', weight: 80 }, { name: 'Row', weight: 70 }],
    }
    render(<ProgressPage workouts={[previous, workout]} />)

    const records = within(screen.getByRole('region', { name: 'Best lifts' }))
    const rows = records.getAllByRole('listitem')

    expect(rows).toHaveLength(2)
    expect(rows[0].textContent).toMatch(/squat/i)
    expect(rows[0].textContent).toContain('100 lb')
    expect(rows[1].textContent).toContain('70 lb')
})

test('Testing View all expands and collapses completed workouts', () => {
    const workouts = Array.from({ length: 6 }, (_, index) => ({
        ...workout,
        id: 'workout-' + index,
        name: 'Workout ' + (index + 1),
        date: '2026-11-' + (index + 10),
    }))
    render(<ProgressPage workouts={workouts} />)

    const recent = within(screen.getByRole('region', { name: 'Completed workouts' }))
    expect(recent.getAllByRole('listitem')).toHaveLength(5)
    expect(recent.getAllByRole('listitem')[0].textContent).toContain('Workout 6')
    fireEvent.click(recent.getByRole('button', { name: 'View all (6)' }))
    expect(recent.getAllByRole('listitem')).toHaveLength(6)
    fireEvent.click(recent.getByRole('button', { name: 'Show less' }))
    expect(recent.getAllByRole('listitem')).toHaveLength(5)
})

test('Testing the empty progress page can open Calendar', () => {
    let page = ''
    render(<ProgressPage onNavigate={(value) => { page = value }} />)

    fireEvent.click(screen.getByRole('button', { name: /open calendar/i }))

    expect(page).toBe('calendar')
})
