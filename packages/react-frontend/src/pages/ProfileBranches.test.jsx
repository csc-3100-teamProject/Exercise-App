import { afterEach, expect, jest, test } from '@jest/globals'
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
    stats: { workouts: 1, weekStreak: 0, personalRecords: 0 },
    feed: [],
    friendsCount: 0,
}
const originalFetch = globalThis.fetch

afterEach(() => {
    cleanup()
    localStorage.clear()
    globalThis.fetch = originalFetch
    jest.useRealTimers()
})

function reply(data) {
    return { ok: true, json: async () => data }
}

function clickButton(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

test('Testing the feed shows completed workouts, times, and optional details', async () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 18, 15) })
    const feed = [
        {
            id: 'w1', name: 'Jacky', isYou: true, workout: 'Easy run',
            at: new Date(2026, 10, 18, 15).toISOString(),
            distanceMi: 3, durationMin: 25, notes: 'Felt good.',
        },
        {
            id: 'w2', name: 'Taylor Reed', workout: 'Bench press', volume: 500,
            at: new Date(2026, 10, 18, 14, 40).toISOString(),
        },
        {
            id: 'w3', name: 'Taylor Reed', workout: 'Leg day',
            at: new Date(2026, 10, 18, 13).toISOString(),
        },
        {
            id: 'w4', name: 'Taylor Reed', workout: 'Morning walk',
            at: new Date(2026, 10, 18, 8).toISOString(),
        },
        {
            id: 'w5', name: 'Taylor Reed', workout: 'Bike ride',
            at: new Date(2026, 10, 17, 17).toISOString(),
        },
        {
            id: 'w6', name: 'Taylor Reed', workout: 'Swim',
            at: new Date(2026, 10, 16, 17).toISOString(),
        },
    ]
    globalThis.fetch = async () => reply({ ...profile, feed })

    render(<ProfilePage user={user} />)

    expect(await screen.findByText('Easy run')).toBeTruthy()
    for (const label of [
        'You', 'Felt good.', '3 miles · 25 min · Just now',
        '500 lb volume · 20 min ago', '2 hr ago',
        /^Today at /, /^Yesterday at /, /^Mon, Nov 16$/,
    ]) {
        expect(screen.getByText(label)).toBeTruthy()
    }
})

test('Testing accepting a request updates the list and removing a friend asks for confirmation', async () => {
    const taylor = {
        id: 'person-1', requestId: 'request-1', name: 'Taylor Reed',
        username: 'taylor', level: 'Beginner', mutualFriends: 1,
    }
    let status = 'received'
    const writes = []
    globalThis.fetch = async (url, options) => {
        if (options.method === 'POST' && url.endsWith('/friend-requests/request-1/accept')) {
            writes.push('POST /friend-requests/request-1/accept')
            status = 'friend'
            return reply({})
        }
        if (options.method === 'DELETE' && url.endsWith('/friends/person-1')) {
            writes.push('DELETE /friends/person-1')
            status = 'none'
            return reply({})
        }
        if (url.endsWith('/friends')) {
            return reply({ requests: status === 'received' ? [taylor] : [] })
        }
        if (url.includes('/people?')) return reply([{ ...taylor, status }])
        if (url.includes('/profile?')) return reply(profile)
        throw new Error('Unexpected request: ' + url)
    }

    render(<ProfilePage user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: /find friends/i }))
    expect(await screen.findByText('1 mutual friend')).toBeTruthy()
    const requests = await screen.findByRole('button', { name: /friend requests/i })
    fireEvent.click(requests)
    expect(screen.getByText('@taylor')).toBeTruthy()
    // Close the request list to accept from Taylor's search result.
    fireEvent.click(requests)
    clickButton('Accept')

    fireEvent.click(await screen.findByRole('button', { name: 'Friends' }))
    expect(screen.queryByRole('button', { name: /friend requests/i })).toBeNull()
    expect(writes).toEqual(['POST /friend-requests/request-1/accept'])
    clickButton('Remove')
    expect(await screen.findByRole('button', { name: 'Add' })).toBeTruthy()
    expect(writes).toEqual(['POST /friend-requests/request-1/accept', 'DELETE /friends/person-1'])
})

test('Testing the Friends tab distinguishes an empty list from no search results', async () => {
    const queries = []
    globalThis.fetch = async (url) => {
        if (url.endsWith('/friends')) return reply({ requests: [] })
        if (url.includes('/people?')) {
            queries.push(new URL(url).searchParams.get('q'))
            return reply([])
        }
        return reply(profile)
    }

    render(<ProfilePage user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: /find friends/i }))
    expect(await screen.findByText('No other people yet.')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Search people by name'), {
        target: { value: '  Taylor & Sam  ' },
    })
    expect(await screen.findByText('No one found.')).toBeTruthy()
    expect(queries).toEqual(['', 'Taylor & Sam'])
})

test('Testing a network failure keeps profile edits available to retry or cancel', async () => {
    let saveAttempts = 0
    globalThis.fetch = async (url, options) => {
        if (options.method === 'PATCH') {
            saveAttempts++
            if (saveAttempts === 1) throw new TypeError('Offline')
            return { ok: false, status: 400 }
        }
        return reply(profile)
    }

    render(<ProfilePage user={user} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jacky Smith' } })
    clickButton('Save changes')

    expect((await screen.findByRole('alert')).textContent)
        .toBe('Could not connect to the server. Please try again.')
    expect(screen.getByLabelText('Full name').value).toBe('Jacky Smith')
    clickButton('Save changes')
    expect(await screen.findByText('Check your details and try again.')).toBeTruthy()

    clickButton('Cancel')
    expect(screen.getByRole('heading', { name: 'Jacky' })).toBeTruthy()
    expect(saveAttempts).toBe(2)
})
