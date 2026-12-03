import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import MyApp from './MyApp'

// Use a fixed backend URL while every request is mocked.
jest.mock('./apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const user = { id: 'user-1', username: 'Jacky', token: 'test-token' }
const originalFetch = globalThis.fetch
const originalScroll = window.scrollTo

beforeEach(() => {
    localStorage.clear()
    window.scrollTo = () => {}
})

afterEach(() => {
    cleanup()
    localStorage.clear()
    globalThis.fetch = originalFetch
    window.scrollTo = originalScroll
})

function response(data) {
    return { ok: true, status: 200, json: async () => data }
}

function fakeServer({ saveWorkout, workouts = [], deleteWorkout, routines = [] } = {}) {
    globalThis.fetch = async (url, options) => {
        if (url.endsWith('/routines') && options?.method === 'POST') {
            const routine = { ...JSON.parse(options.body), _id: `routine-${routines.length + 1}` }
            routines.push(routine)
            return { ...response(routine), status: 201 }
        }
        if (url.endsWith('/routines')) return response(routines)
        if (url.endsWith('/auth/login')) return response(user)
        if (url.includes('/overview?')) {
            return response({
                user,
                today: '2026-11-18',
                week: [],
                todaysPlan: [],
                recentActivity: [],
                weeklyGoal: { completed: 0, goal: 5, remaining: 5, daysRemaining: 4 },
                streak: { weeks: 0, longestWeeks: 0, days: [] },
                trainingVolume: { total: 0, changePct: null, daily: [] },
            })
        }
        if (url.includes('/profile?date=')) {
            return response({
                user: { displayName: 'Jacky', email: 'jacky@example.com', level: 'Beginner' },
                stats: { workouts: 0, weekStreak: 0, personalRecords: 0 },
                feed: [],
                friendsCount: 0,
            })
        }
        if (url.endsWith('/workouts') && options?.method === 'POST') {
            return saveWorkout(JSON.parse(options.body), options)
        }
        if (url.includes('/workouts/') && options?.method === 'DELETE') {
            return deleteWorkout(url, options)
        }
        if (url.endsWith('/workouts')) return response(workouts)
        throw new Error('Unexpected request: ' + url)
    }
}

function clickButton(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

async function logIn() {
    render(<MyApp />)
    fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'jacky@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: 'test-password' },
    })
    clickButton('Log in')
    await screen.findByText('Nothing planned today')
}

// Login and navigation
test('Testing the app starts at login', () => {
    render(<MyApp />)
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy()
})

test('Testing login stores the token and logging out returns to login', async () => {
    fakeServer()
    await logIn()
    expect(localStorage.getItem('token')).toBe('test-token')

    clickButton('Profile')
    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy()
    expect(localStorage.getItem('token')).toBeNull()
})

// Scheduling through the real pages
test('Testing a saved routine schedules a new workout with its exercises', async () => {
    let request = null
    let auth = ''
    const routines = []
    fakeServer({
        routines,
        saveWorkout(workout, options) {
            request = workout
            auth = options.headers.Authorization
            return response({ ...workout, _id: 'workout-1' })
        },
    })
    await logIn()
    clickButton('Routines')
    clickButton('Use Upper Body as a template')
    clickButton('+ Add exercise')
    const fourth = () => within(screen.getByRole('group', { name: 'Exercise 4' }))
    fireEvent.change(fourth().getByLabelText('Exercise name'), { target: { value: 'Plank' } })
    fireEvent.change(fourth().getByLabelText('Time (seconds)'), { target: { value: '45' } })
    clickButton('Create routine')
    expect(await screen.findByText('Routine saved.')).toBeTruthy()
    const [saved] = screen.getAllByRole('article', { name: 'Upper Body' })
    fireEvent.click(within(saved).getByRole('button', { name: 'Schedule' }))

    expect(screen.getByLabelText('Workout name').value).toBe('Upper Body')
    expect(screen.getByLabelText('Duration (minutes, optional)').value).toBe('45')
    expect(screen.getByText('Exercises: Barbell bench press, Seated cable row, Seated dumbbell shoulder press, Plank')).toBeTruthy()
    clickButton('Schedule workout')

    expect(await screen.findByText('Workout scheduled.')).toBeTruthy()
    expect(request).toMatchObject({
        name: 'Upper Body',
        category: 'Strength',
        durationMin: 45,
        completed: false,
        exercises: [
            { name: 'Barbell bench press', sets: 3, reps: 8 },
            { name: 'Seated cable row', sets: 3, reps: 10 },
            { name: 'Seated dumbbell shoulder press', sets: 3, reps: 10 },
            { name: 'Plank', exerciseId: 'ex-076', trackingFormat: 'timed_hold', durationSec: 45 },
        ],
    })
    expect(auth).toBe('Bearer test-token')
    expect(request.id).toBeUndefined()
    expect(request._id).toBeUndefined()
    expect(screen.getByRole('heading', { name: 'Upper Body' })).toBeTruthy()
    expect(routines).toHaveLength(1)
})

test('Testing a workout can be retried after the server refuses to save it', async () => {
    let requests = 0
    let duration = null
    fakeServer({
        saveWorkout(workout) {
            requests++
            duration = workout.durationMin
            if (requests === 1) return { ok: false }
            return response({ ...workout, _id: 'workout-1' })
        },
    })
    await logIn()
    clickButton('Calendar')
    clickButton('Schedule a workout')
    fireEvent.change(screen.getByLabelText('Workout name'), {
        target: { value: 'Morning run' },
    })
    clickButton('Schedule workout')

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByLabelText('Workout name').value).toBe('Morning run')
    clickButton('Schedule workout')

    expect(await screen.findByText('Workout scheduled.')).toBeTruthy()
    expect(requests).toBe(2)
    expect(duration).toBeUndefined()
})

test('Testing deleting sends DELETE and undo creates a fresh workout', async () => {
    const workout = {
        _id: 'saved-workout',
        name: 'Morning run',
        category: 'Cardio',
        date: new Date().toLocaleDateString('en-CA'),
        time: '08:00',
        completed: false,
    }
    let deletedUrl = ''
    let restored = null
    fakeServer({
        workouts: [workout],
        deleteWorkout(url) {
            deletedUrl = url
            return { ok: true, status: 204 }
        },
        saveWorkout(body) {
            restored = body
            return response({ ...body, _id: 'restored-workout' })
        },
    })
    await logIn()
    clickButton('Calendar')
    await screen.findByRole('heading', { name: 'Morning run' })
    clickButton('Delete')

    expect(await screen.findByText('Workout deleted.')).toBeTruthy()
    expect(deletedUrl.endsWith('/workouts/saved-workout')).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Morning run' })).toBeNull()

    clickButton('Undo')
    expect(await screen.findByText('Workout restored.')).toBeTruthy()
    expect(restored.name).toBe('Morning run')
    expect(restored._id).toBeUndefined()
    expect(screen.getByRole('heading', { name: 'Morning run' })).toBeTruthy()
})
