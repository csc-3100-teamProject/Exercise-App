import { afterEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MyApp from './MyApp'

jest.mock('./apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const originalFetch = globalThis.fetch
const originalScroll = window.scrollTo

afterEach(() => {
    cleanup()
    localStorage.clear()
    globalThis.fetch = originalFetch
    window.scrollTo = originalScroll
})

test('Testing a scheduled workout started from Home resumes and updates the original workout', async () => {
    const user = { id: 'u1', username: 'Jordan', token: 'test-token' }
    const now = new Date()
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'),
        String(now.getDate()).padStart(2, '0')].join('-')
    const planned = {
        name: 'Core day', category: 'Strength', date: today, time: '12:00',
        exercises: [{ name: 'Plank', sets: 1, trackingFormat: 'timed_hold', durationSec: 30 }],
    }
    // The calendar endpoint uses _id. The overview endpoint exposes it as id.
    const summary = {
        user, today, week: [], todaysPlan: [{ ...planned, id: 'w1' }], recentActivity: [],
        weeklyGoal: { completed: 0, goal: 5, remaining: 5, daysRemaining: 3, status: 'On track' },
        streak: { weeks: 0, longestWeeks: 0, days: [] },
        trainingVolume: { total: 0, changePct: null, daily: [] },
    }
    const writes = []
    const reply = (body) => ({ ok: true, status: 200, json: async () => body })
    globalThis.fetch = async (url, options = {}) => {
        if (url.endsWith('/auth/login')) return reply(user)
        if (url.includes('/overview?')) return reply(summary)
        if (options.method === 'PATCH' || options.method === 'POST') {
            const body = JSON.parse(options.body)
            writes.push({ url, method: options.method, body })
            return reply({ ...body, _id: 'w1' })
        }
        if (url.endsWith('/workouts')) return reply([{ ...planned, _id: 'w1', completed: false }])
        throw new Error('Unexpected test request: ' + url)
    }
    window.scrollTo = () => {}
    async function logIn() {
        render(<MyApp />)
        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jordan@example.test' } })
        fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } })
        fireEvent.click(screen.getByRole('button', { name: 'Log in' }))
    }

    await logIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Start workout' }))
    fireEvent.click(screen.getByRole('button', { name: 'Log set 1' }))
    expect(writes).toHaveLength(0)

    cleanup() // Simulate closing the app; keep the browser's local storage.
    await logIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Resume workout' }))
    expect(screen.getByRole('status').textContent).toBe('1 of 1 sets logged')
    fireEvent.click(screen.getByRole('button', { name: 'Finish workout' }))
    await screen.findByRole('heading', { name: 'Progress' })
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
        method: 'PATCH', url: 'http://localhost:8000/users/u1/workouts/w1',
        body: { completed: true, exercises: [{ name: 'Plank', setLogs: [{ durationSec: 30 }] }] },
    })
    expect(localStorage.getItem('formflow-active-workout-u1')).toBeNull()
})
