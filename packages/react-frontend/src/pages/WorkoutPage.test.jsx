import { useState } from 'react'
import { expect, test } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import WorkoutPage from './WorkoutPage'
import { startExercise } from './workoutSession'

test('Testing a routine target does not count until the set is logged', () => {
    function TestWorkout() {
        const [session, change] = useState({
            name: 'Core day', category: 'Strength',
            exercises: [startExercise({ name: 'Plank', sets: 1, durationSec: 30 })],
        })
        return <WorkoutPage session={session} onChange={change} />
    }
    render(<TestWorkout />)

    expect(screen.getByLabelText('Time (seconds)').value).toBe('30')
    expect(screen.getByRole('button', { name: 'Finish workout' }).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Log set 1' }))
    expect(screen.getByRole('button', { name: 'Finish workout' }).disabled).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Edit set 1' }))
    expect(screen.getByRole('button', { name: 'Finish workout' }).disabled).toBe(true)
})
