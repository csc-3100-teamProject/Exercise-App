import { afterEach, beforeEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import ProfilePage from './ProfilePage'

jest.mock('../apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const user = { id: 'user-1', username: 'Jacky' }
const profile = {
    user: {
        displayName: 'Jacky', fullName: '', username: 'Jacky',
        email: 'jacky@example.com', level: 'Beginner', units: 'Imperial',
        weeklyGoal: 5, equipment: 'Full gym', bio: '',
    },
    stats: { workouts: 3, weekStreak: 1, personalRecords: 2 },
    feed: [],
    friendsCount: 0,
}
const originalFetch = globalThis.fetch

beforeEach(() => {
    localStorage.setItem('token', 'test-token')
})

afterEach(() => {
    cleanup()
    localStorage.clear()
    globalThis.fetch = originalFetch
})

function response(data) {
    return { ok: true, json: async () => data }
}

function clickButton(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

test('Testing the current profile loads with a date and a login token', async () => {
    let request = null
    globalThis.fetch = async (url, options) => {
        request = { url, ...options }
        return response(profile)
    }

    render(<ProfilePage user={user} />)

    expect(screen.getByRole('status').textContent).toBe('Loading...')
    expect(await screen.findByRole('heading', { name: 'Jacky' })).toBeTruthy()
    expect(screen.getByText('jacky@example.com')).toBeTruthy()
    expect(request.url).toMatch(/\/users\/user-1\/profile\?date=\d{4}-\d{2}-\d{2}$/)
    expect(request.headers.Authorization).toBe('Bearer test-token')
})

test('Testing a failed profile request shows an error', async () => {
    globalThis.fetch = async () => ({ ok: false, status: 401 })

    render(<ProfilePage user={user} />)

    const error = await screen.findByRole('alert')
    expect(error.textContent).toBe('Could not load your profile. Please try again.')
})

test('Testing saving edits reloads the profile with the new name and goal', async () => {
    let current = profile
    let request = null
    globalThis.fetch = async (url, options) => {
        if (options?.method === 'PATCH') {
            request = { url, ...options }
            const fields = JSON.parse(options.body)
            current = { ...profile, user: { ...profile.user, ...fields, displayName: fields.fullName } }
            return response(current.user)
        }
        return response(current)
    }

    render(<ProfilePage user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    fireEvent.change(screen.getByLabelText('Full name'), {
        target: { value: '  Sam Example  ' },
    })
    fireEvent.change(screen.getByLabelText('Weekly workout goal'), {
        target: { value: '4' },
    })
    clickButton('Save changes')

    expect(await screen.findByRole('heading', { name: 'Sam Example' })).toBeTruthy()
    expect(request.url.endsWith('/users/user-1/profile')).toBe(true)
    expect(request.headers.Authorization).toBe('Bearer test-token')
    expect(JSON.parse(request.body)).toMatchObject({
        fullName: 'Sam Example', email: 'jacky@example.com', weeklyGoal: 4,
    })
})

test('Testing a duplicate email leaves the edit form open', async () => {
    globalThis.fetch = async (url, options) => {
        if (options?.method === 'PATCH') return { ok: false, status: 409 }
        return response(profile)
    }

    render(<ProfilePage user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'taken@example.com' },
    })
    clickButton('Save changes')

    const error = await screen.findByRole('alert')
    expect(error.textContent).toBe('That email is already in use.')
    expect(screen.getByLabelText('Email').value).toBe('taken@example.com')
})

test('Testing the Friends tab loads people and sends a friend request', async () => {
    let request = null
    let sent = false
    globalThis.fetch = async (url, options) => {
        if (url.endsWith('/friends')) {
            if (options?.method === 'POST') {
                request = { url, ...options }
                sent = true
                return response({})
            }
            return response({ requests: [], friends: [] })
        }
        if (url.includes('/people?')) {
            return response([{
                id: 'person-1', name: 'Taylor Example', username: 'taylor',
                level: 'Beginner', status: sent ? 'sent' : 'none',
            }])
        }
        return response(profile)
    }

    render(<ProfilePage user={user} />)
    await screen.findByRole('heading', { name: 'Jacky' })
    fireEvent.click(screen.getByRole('tab', { name: /friends/i }))
    expect(await screen.findByText('Taylor Example')).toBeTruthy()
    clickButton('Add')

    const requested = await screen.findByRole('button', { name: 'Requested' })
    expect(requested.disabled).toBe(true)
    expect(JSON.parse(request.body)).toEqual({ userId: 'person-1' })
    expect(request.headers.Authorization).toBe('Bearer test-token')
})

test('Testing the profile logout button calls the app', async () => {
    let loggedOut = false
    globalThis.fetch = async () => response(profile)
    render(<ProfilePage user={user} onLogout={() => { loggedOut = true }} />)

    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(loggedOut).toBe(true)
})
