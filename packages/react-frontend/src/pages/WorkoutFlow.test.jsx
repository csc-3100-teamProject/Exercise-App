import { useState } from 'react'
import { afterEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import WorkoutPage, { LoggedSets } from './WorkoutPage'

afterEach(cleanup)

function renderWorkout(props = {}) {
    function TestWorkout() {
        const [session, change] = useState({ name: 'Leg day', category: 'Strength', exercises: [] })
        return <WorkoutPage session={session} onChange={change} {...props} />
    }
    render(<TestWorkout />)
}

function input(label, value) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

function button(name) {
    return screen.getByRole('button', { name })
}

function add(name) {
    input('Exercise name', name)
    fireEvent.click(button('+ Add exercise'))
}

test('Testing the last unlogged set blocks Finish and editing a set unlocks its inputs', async () => {
    const finish = jest.fn()
    renderWorkout({ onFinish: finish })
    add('Barbell bench press')
    fireEvent.click(button('Log set 1'))
    expect(screen.getByRole('alert').textContent).toMatch(/enter valid values/i)
    input('Reps', '8')
    input('Load (lb)', '95')
    fireEvent.click(button('+ Add set'))
    fireEvent.click(button('Log set 1'))
    expect(button('Finish workout').disabled).toBe(true)
    expect(button('Remove exercise').disabled).toBe(true)
    fireEvent.click(button('Log set 2'))
    expect(screen.getByRole('status').textContent).toBe('2 of 2 sets logged')
    fireEvent.click(button('Edit set 2'))
    expect(button('Finish workout').disabled).toBe(true)
    fireEvent.change(screen.getAllByLabelText('Load (lb)')[1], { target: { value: '105' } })
    fireEvent.click(button('Log set 2'))
    fireEvent.click(button('Finish workout'))
    await waitFor(() => expect(button('Finish workout').disabled).toBe(false))
    expect(finish).toHaveBeenCalledTimes(1)
    expect(finish.mock.calls[0][0].exercises[0].rows.map((row) => Number(row.weight))).toEqual([95, 105])
})

test('Testing a failed save keeps the finished sets available for retry', async () => {
    const finish = jest.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined)
    renderWorkout({ onFinish: finish })
    add('Plank')
    input('Time (seconds)', '30')
    fireEvent.click(button('Log set 1'))
    fireEvent.click(button('Finish workout'))
    expect((await screen.findByRole('alert')).textContent).toMatch(/sets are still here/i)
    expect(screen.getByLabelText('Time (seconds)').value).toBe('30')
    fireEvent.click(button('Finish workout'))
    await waitFor(() => expect(button('Finish workout').disabled).toBe(false))
    expect(finish).toHaveBeenCalledTimes(2)
})

test('Testing a member can change or discard a draft without saving', () => {
    const discard = jest.fn()
    const finish = jest.fn()
    renderWorkout({ onDiscard: discard, onFinish: finish })
    input('Workout name', 'Quick walk')
    input('Category', 'Cardio')
    add('Outdoor walking')
    fireEvent.click(button('+ Add set'))
    fireEvent.click(button('Remove set 2'))
    expect(screen.getByRole('status').textContent).toBe('0 of 1 sets logged')
    fireEvent.click(button('Remove exercise'))
    expect(screen.getByRole('status').textContent).toBe('0 of 0 sets logged')
    fireEvent.click(button('Discard workout'))
    fireEvent.click(button('Keep workout'))
    expect(discard).not.toHaveBeenCalled()
    fireEvent.click(button('Discard workout'))
    fireEvent.click(button('Discard workout and sets'))
    expect(discard).toHaveBeenCalledTimes(1)
    expect(finish).not.toHaveBeenCalled()
})

test('Testing completed workout details show actual reps and load for each set', () => {
    render(<LoggedSets exercises={[
        { name: 'Bench', trackingFormat: 'weight_reps', setLogs: [{ reps: 8, weight: 95 }, { reps: 6, weight: 105 }] },
        { name: 'Planned only', reps: 12 },
    ]} />)
    fireEvent.click(screen.getByText('View logged sets'))
    expect(screen.getByText('8 reps · 95 lb load')).toBeTruthy()
    expect(screen.getByText('6 reps · 105 lb load')).toBeTruthy()
    expect(screen.queryByText('Planned only')).toBeNull()
})
