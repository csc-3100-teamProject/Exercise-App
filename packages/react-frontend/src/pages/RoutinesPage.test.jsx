import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import RoutinesPage from './RoutinesPage'

jest.mock('../apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const user = { id: 'user-1' }
const routine = {
    _id: 'r1',
    name: 'Leg day',
    category: 'Strength',
    durationMin: 45,
    exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 95 }],
}
const originalFetch = globalThis.fetch
const originalScroll = window.scrollTo
let server

// An in-memory routines API that records every request.
function fakeApi(routines = [], { failLoad = false } = {}) {
    server = { routines: routines.map((item) => ({ ...item })), requests: [] }
    globalThis.fetch = async (url, options = {}) => {
        const method = options.method || 'GET'
        const body = options.body ? JSON.parse(options.body) : undefined
        server.requests.push({ method, url, body, auth: options.headers?.Authorization })
        const reply = (data, status = 200) => ({
            ok: true, status, json: async () => data, text: async () => '',
        })
        if (method === 'GET') {
            if (failLoad) return { ok: false, status: 500, text: async () => 'Unable to get routines' }
            return reply(server.routines)
        }
        if (method === 'POST') {
            const saved = { ...body, _id: `r${server.routines.length + 2}` }
            server.routines.push(saved)
            return reply(saved, 201)
        }
        const id = url.split('/').pop()
        if (method === 'PUT') {
            const saved = { ...body, _id: id }
            server.routines = server.routines.map((item) => (item._id === id ? saved : item))
            return reply(saved)
        }
        server.routines = server.routines.filter((item) => item._id !== id)
        return reply(null, 204)
    }
}

const writes = () => server.requests.filter((request) => request.method !== 'GET')

beforeEach(() => {
    window.scrollTo = () => {}
})

afterEach(() => {
    cleanup()
    globalThis.fetch = originalFetch
    window.scrollTo = originalScroll
})

function clickButton(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

async function renderPage(props = {}) {
    render(<RoutinesPage user={user} token="test-token" {...props} />)
    await screen.findByRole('button', { name: 'New routine' })
    await new Promise((resolve) => setTimeout(resolve, 0))
}

// Starter templates and creating routines
test('Testing a starter template opens its exercises and returns to the list', async () => {
    fakeApi()
    await renderPage()
    const template = within(screen.getByRole('article', { name: 'Upper Body' }))
    fireEvent.click(template.getByRole('button', { name: 'View' }))
    expect(screen.getByRole('heading', { name: 'Upper Body' })).toBeTruthy()
    expect(screen.getByText('Barbell bench press')).toBeTruthy()
    clickButton('‹ All routines')
    expect(screen.getByRole('heading', { name: 'Routines' })).toBeTruthy()
})

test('Testing a new routine is sent to the server and listed', async () => {
    fakeApi()
    await renderPage()
    clickButton('New routine')
    const dialog = within(screen.getByRole('dialog', { name: 'Create routine' }))
    fireEvent.change(dialog.getByLabelText('Routine name'), { target: { value: '  Push day  ' } })
    fireEvent.change(dialog.getByLabelText('Exercise name'), { target: { value: 'Push-up' } })
    fireEvent.change(dialog.getByLabelText('Sets'), { target: { value: '3' } })
    fireEvent.change(dialog.getByLabelText('Reps'), { target: { value: '12' } })
    clickButton('Create routine')

    expect(await screen.findByText('Routine saved.')).toBeTruthy()
    expect(writes()).toHaveLength(1)
    expect(writes()[0]).toMatchObject({
        method: 'POST',
        url: 'http://localhost:8000/users/user-1/routines',
        auth: 'Bearer test-token',
        body: { name: 'Push day', category: 'Strength', exercises: [{ name: 'Push-up', sets: 3, reps: 12 }] },
    })
    expect(screen.getByRole('article', { name: 'Push day' })).toBeTruthy()
})

test('Testing a template is copied into a new routine', async () => {
    fakeApi()
    await renderPage()
    clickButton('Use Cardio Session as a template')
    expect(screen.getByLabelText('Routine name').value).toBe('Cardio Session')
    clickButton('Create routine')

    expect(await screen.findByText('Routine saved.')).toBeTruthy()
    expect(writes()[0]).toMatchObject({ method: 'POST', body: { name: 'Cardio Session', category: 'Cardio' } })
    expect(screen.getAllByRole('article', { name: 'Cardio Session' })).toHaveLength(2)
})

test('Testing a blank exercise name prevents saving', async () => {
    fakeApi()
    await renderPage()
    clickButton('New routine')
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Arms' } })
    clickButton('Create routine')
    expect(screen.getByRole('alert').textContent).toBe('Enter a name for each exercise.')
    expect(writes()).toHaveLength(0)
})

// Saved routines
test('Testing editing a routine updates it by its ID', async () => {
    fakeApi([routine])
    await renderPage()
    clickButton('Edit Leg day')
    expect(screen.getByRole('heading', { name: 'Edit routine' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Leg day B' } })
    clickButton('Save changes')

    expect(await screen.findByText('Routine updated.')).toBeTruthy()
    expect(writes()[0]).toMatchObject({
        method: 'PUT',
        url: 'http://localhost:8000/users/user-1/routines/r1',
        body: { name: 'Leg day B', exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 95 }] },
    })
    expect(screen.getByRole('heading', { name: 'Leg day B' })).toBeTruthy()
})

test('Testing duplicate saves a separate routine', async () => {
    fakeApi([routine])
    await renderPage()
    fireEvent.click(within(screen.getByRole('article', { name: 'Leg day' })).getByRole('button', { name: 'View' }))
    clickButton('Duplicate')
    expect(screen.getByLabelText('Routine name').value).toBe('Leg day copy')
    clickButton('Create routine')

    expect(await screen.findByText('Routine saved.')).toBeTruthy()
    expect(writes()).toEqual([expect.objectContaining({ method: 'POST' })])
    expect(server.routines.map((item) => item.name)).toEqual(['Leg day', 'Leg day copy'])
})

test('Testing deleting requires confirmation and removes the routine', async () => {
    fakeApi([routine])
    await renderPage()
    fireEvent.click(within(screen.getByRole('article', { name: 'Leg day' })).getByRole('button', { name: 'View' }))
    clickButton('Delete')
    expect(writes()).toHaveLength(0)
    clickButton('Delete routine')

    expect(await screen.findByText('Routine deleted.')).toBeTruthy()
    expect(writes()[0]).toMatchObject({ method: 'DELETE', url: 'http://localhost:8000/users/user-1/routines/r1' })
    expect(screen.queryByRole('article', { name: 'Leg day' })).toBeNull()
})

test('Testing search finds a routine by exercise name', async () => {
    fakeApi([
        routine,
        { ...routine, _id: 'r2', name: 'Push', exercises: [{ name: 'Bench press', sets: 3, reps: 8 }] },
        { ...routine, _id: 'r3', name: 'Pull', exercises: [{ name: 'Row', sets: 3, reps: 8 }] },
        { ...routine, _id: 'r4', name: 'Core', exercises: [{ name: 'Crunch', sets: 3, reps: 8 }] },
    ])
    await renderPage()
    fireEvent.change(screen.getByLabelText('Search routines'), { target: { value: 'bench' } })
    const list = within(screen.getByRole('region', { name: 'Your routines' }))
    expect(list.getAllByRole('article').map((card) => card.getAttribute('aria-label'))).toEqual(['Push'])
})

test('Testing the category filter shows the create card when nothing matches', async () => {
    fakeApi([routine])
    await renderPage()
    clickButton('Mobility')
    expect(screen.queryByRole('article', { name: 'Leg day' })).toBeNull()
    expect(screen.getByRole('button', { name: /Create a routine/ })).toBeTruthy()
    expect(screen.getByRole('article', { name: 'Mobility Session' })).toBeTruthy()
})

test('Testing schedule passes the saved routine to the app', async () => {
    let scheduled = null
    fakeApi([routine])
    await renderPage({ onUseRoutine: (value) => { scheduled = value } })
    fireEvent.click(within(screen.getByRole('article', { name: 'Leg day' })).getByRole('button', { name: 'Schedule' }))
    expect(scheduled).toMatchObject({ id: 'r1', name: 'Leg day' })
})

test('Testing a logged-out user is asked to log in', () => {
    fakeApi([routine])
    render(<RoutinesPage user={user} />)
    expect(screen.getByRole('alert').textContent).toBe('Please log in to view routines.')
    expect(server.requests).toHaveLength(0)
})

test('Testing a failed load shows the server error', async () => {
    fakeApi([routine], { failLoad: true })
    render(<RoutinesPage user={user} token="test-token" />)
    expect((await screen.findByRole('alert')).textContent).toBe('Unable to get routines')
})

test('Testing a catalog exercise uses seconds instead of reps and saves its ID', async () => {
    fakeApi()
    await renderPage()
    clickButton('New routine')
    fireEvent.change(screen.getByLabelText('Routine name'), { target: { value: 'Core' } })
    fireEvent.change(screen.getByLabelText('Exercise name'), { target: { value: 'Plank' } })
    expect(screen.queryByLabelText('Reps')).toBeNull()
    fireEvent.change(screen.getByLabelText('Time (seconds)'), { target: { value: '45' } })
    clickButton('Create routine')

    expect(await screen.findByText('Routine saved.')).toBeTruthy()
    expect(writes()[0].body.exercises).toEqual([
        { name: 'Plank', exerciseId: 'ex-076', trackingFormat: 'timed_hold', durationSec: 45 },
    ])
})
