import { afterEach, beforeEach, expect, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import RoutinesPage from './RoutinesPage'

const user = { id: 'user-1' }
const storageKey = 'formflow-routines-user-1'
const routine = {
    id: 'r1',
    name: 'Leg day',
    category: 'Strength',
    durationMin: 45,
    exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 95 }],
}
const originalScroll = window.scrollTo

beforeEach(() => {
    localStorage.clear()
    window.scrollTo = () => {}
})

afterEach(() => {
    cleanup()
    localStorage.clear()
    window.scrollTo = originalScroll
})

function clickButton(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

function saveSampleRoutine() {
    localStorage.setItem(storageKey, JSON.stringify([routine]))
}

function readSavedRoutines() {
    return JSON.parse(localStorage.getItem(storageKey))
}

// Starter templates and creating routines
test('Testing a starter template shows and hides its exercises', () => {
    render(<RoutinesPage user={user} />)
    const upperBody = within(screen.getByRole('article', { name: 'Upper Body' }))

    expect(screen.getByText('No saved routines yet.')).toBeTruthy()
    fireEvent.click(upperBody.getByRole('button', { name: 'View exercises' }))
    expect(upperBody.getByText('Barbell bench press')).toBeTruthy()
    fireEvent.click(upperBody.getByRole('button', { name: 'Hide exercises' }))
    expect(upperBody.queryByText('Barbell bench press')).toBeNull()
})

test('Testing a new routine saves its exercises and loads again', () => {
    const page = render(<RoutinesPage user={user} />)
    clickButton('+ New routine')
    fireEvent.change(screen.getByLabelText('Routine name'), {
        target: { value: '  Leg day  ' },
    })
    fireEvent.change(screen.getByLabelText('Exercise name'), {
        target: { value: 'Squat' },
    })
    fireEvent.change(screen.getByLabelText('Sets'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Load (lb)'), {
        target: { value: '95.5' },
    })
    clickButton('+ Add exercise')
    const second = within(screen.getByRole('group', { name: 'Exercise 2' }))
    fireEvent.change(second.getByLabelText('Exercise name'), {
        target: { value: 'Step-up' },
    })
    clickButton('Save routine')

    expect(readSavedRoutines()[0]).toMatchObject({
        name: 'Leg day',
        exercises: [{ name: 'Squat', sets: 3, weight: 95.5 }, { name: 'Step-up' }],
    })
    expect(readSavedRoutines()[0].durationMin).toBeUndefined()

    page.unmount()
    render(<RoutinesPage user={user} />)
    const saved = within(screen.getByRole('article', { name: 'Leg day' }))
    fireEvent.click(saved.getByRole('button', { name: 'View exercises' }))
    expect(saved.getByText('Step-up')).toBeTruthy()
})

test('Testing a template is copied before editing and saving', () => {
    render(<RoutinesPage user={user} />)
    const upperBody = within(screen.getByRole('article', { name: 'Upper Body' }))
    fireEvent.click(upperBody.getByRole('button', { name: 'Use template' }))
    expect(screen.getByLabelText('Duration (minutes, optional)').value).toBe('45')
    fireEvent.change(screen.getByLabelText('Routine name'), {
        target: { value: 'My upper body routine' },
    })
    clickButton('Save routine')

    expect(readSavedRoutines()[0].name).toBe('My upper body routine')
    expect(readSavedRoutines()[0].id).not.toBe('upper')
    expect(screen.getByRole('article', { name: 'Upper Body' })).toBeTruthy()
})

test('Testing a blank exercise name prevents saving', () => {
    render(<RoutinesPage user={user} />)
    clickButton('+ New routine')
    fireEvent.change(screen.getByLabelText('Routine name'), {
        target: { value: 'Leg day' },
    })
    fireEvent.change(screen.getByLabelText('Exercise name'), {
        target: { value: '   ' },
    })
    clickButton('Save routine')

    expect(screen.getByRole('alert').textContent).toBe('Enter a name for each exercise.')
    expect(localStorage.getItem(storageKey)).toBeNull()
})

// Managing saved routines
test('Testing editing a routine keeps its original ID', () => {
    saveSampleRoutine()
    render(<RoutinesPage user={user} />)
    clickButton('Edit')
    fireEvent.change(screen.getByLabelText('Routine name'), {
        target: { value: 'Heavy leg day' },
    })
    clickButton('Save routine')

    expect(readSavedRoutines()).toHaveLength(1)
    expect(readSavedRoutines()[0]).toMatchObject({ id: 'r1', name: 'Heavy leg day' })
})

test('Testing duplicate saves a separate routine', () => {
    saveSampleRoutine()
    render(<RoutinesPage user={user} />)
    clickButton('Duplicate')
    clickButton('Save routine')

    const [original, copy] = readSavedRoutines()
    expect(original).toEqual(routine)
    expect(copy.name).toBe('Leg day copy')
    expect(copy.id).not.toBe(original.id)
    expect(copy.exercises[0]).toMatchObject(original.exercises[0])
})

test('Testing deleting requires confirmation and removes the saved routine', () => {
    saveSampleRoutine()
    render(<RoutinesPage user={user} />)
    clickButton('Delete')
    clickButton('Keep routine')
    expect(readSavedRoutines()).toHaveLength(1)

    clickButton('Delete')
    clickButton('Delete routine')

    expect(readSavedRoutines()).toEqual([])
    expect(screen.queryByRole('article', { name: 'Leg day' })).toBeNull()
})

test('Testing search finds a routine by exercise name', () => {
    saveSampleRoutine()
    render(<RoutinesPage user={user} />)
    const search = screen.getByLabelText('Search routines')
    fireEvent.change(search, { target: { value: 'deadlift' } })
    expect(screen.getByText('No routines match your search.')).toBeTruthy()

    fireEvent.change(search, { target: { value: ' SQUAT ' } })
    expect(screen.getByRole('article', { name: 'Leg day' })).toBeTruthy()
})

test('Testing schedule passes the saved routine to the app', () => {
    let selected = null
    saveSampleRoutine()
    render(<RoutinesPage user={user} onUseRoutine={(value) => { selected = value }} />)

    clickButton('Schedule in Calendar')

    expect(selected).toEqual(routine)
})

test('Testing a different user does not see the saved routine', () => {
    saveSampleRoutine()
    render(<RoutinesPage user={{ id: 'user-2' }} />)

    expect(screen.queryByRole('article', { name: 'Leg day' })).toBeNull()
    expect(readSavedRoutines()).toEqual([routine])
})

test('Testing unreadable saved routines are left in storage', () => {
    const savedText = '{invalid JSON'
    localStorage.setItem(storageKey, savedText)
    render(<RoutinesPage user={user} />)

    expect(screen.getByRole('alert').textContent).toContain('Could not load')
    expect(screen.getByRole('button', { name: '+ New routine' }).disabled).toBe(true)
    expect(localStorage.getItem(storageKey)).toBe(savedText)
})

test('Testing a catalog exercise uses seconds instead of reps and saves its ID', () => {
    render(<RoutinesPage user={user} />)
    clickButton('+ New routine')
    fireEvent.change(screen.getByLabelText('Routine name'), {
        target: { value: 'Core day' },
    })
    fireEvent.change(screen.getByLabelText('Exercise name'), {
        target: { value: 'plank' },
    })
    expect(screen.queryByLabelText('Reps')).toBeNull()
    fireEvent.change(screen.getByLabelText('Time (seconds)'), {
        target: { value: '30' },
    })
    clickButton('Save routine')

    expect(readSavedRoutines()[0].exercises[0]).toEqual({
        name: 'Plank',
        exerciseId: 'ex-076',
        trackingFormat: 'timed_hold',
        durationSec: 30,
    })
})
