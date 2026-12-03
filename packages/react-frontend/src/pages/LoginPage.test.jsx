import { afterEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import LoginPage from './LoginPage'

jest.mock('../apiConfig', () => ({ API_URL: 'http://localhost:8000' }))

const originalFetch = globalThis.fetch

afterEach(() => {
    cleanup()
    globalThis.fetch = originalFetch
})

function enterCredentials() {
    fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'jacky@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: 'test-password' },
    })
}

// Login tests
test('Testing successful login passes the user back to the app', async () => {
    const user = { id: 'user-1', username: 'Jacky', token: 'test-token' }
    let loggedInUser = null
    let request = null
    globalThis.fetch = async (url, options) => {
        request = { url, ...options }
        return { status: 200, json: async () => user }
    }

    render(<LoginPage onLogin={(value) => { loggedInUser = value }} />)
    enterCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(loggedInUser).toEqual(user))
    expect(request.url.endsWith('/auth/login')).toBe(true)
    expect(request.method).toBe('POST')
    expect(JSON.parse(request.body)).toEqual({
        email: 'jacky@example.com',
        password: 'test-password',
    })
})

test('Testing a rejected login shows an error and keeps the user signed out', async () => {
    let loggedInUser = null
    globalThis.fetch = async () => ({ status: 401 })

    render(<LoginPage onLogin={(value) => { loggedInUser = value }} />)
    enterCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    const error = await screen.findByRole('alert')
    expect(error.textContent).toBe('Incorrect email or password.')
    expect(loggedInUser).toBeNull()
})

// Signup tests
test('Testing signup submits a username and returns to the login form', async () => {
    let request = null
    globalThis.fetch = async (url, options) => {
        request = { url, ...options }
        return { status: 201 }
    }

    render(<LoginPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.change(screen.getByLabelText('Username'), {
        target: { value: '  Jacky  ' },
    })
    enterCredentials()
    fireEvent.click(screen.getByRole('checkbox', { name: /at least 13/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    const result = await screen.findByRole('status')
    expect(result.textContent).toBe('Account created. Log in to continue.')
    expect(request.url.endsWith('/users')).toBe(true)
    expect(JSON.parse(request.body)).toEqual({
        username: 'Jacky',
        email: 'jacky@example.com',
        password: 'test-password',
        acceptedTerms: true,
    })
    expect(screen.queryByLabelText('Username')).toBeNull()
})

test('Testing signup does not submit a blank username', () => {
    let requests = 0
    globalThis.fetch = async () => {
        requests++
        return { status: 201 }
    }

    render(<LoginPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.change(screen.getByLabelText('Username'), {
        target: { value: '   ' },
    })
    enterCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert').textContent).toBe('Enter a username.')
    expect(requests).toBe(0)
})

test('Testing signup with an existing account shows the conflict message', async () => {
    globalThis.fetch = async () => ({ status: 409 })

    render(<LoginPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.change(screen.getByLabelText('Username'), {
        target: { value: 'Jacky' },
    })
    enterCredentials()
    fireEvent.click(screen.getByRole('checkbox', { name: /at least 13/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    const error = await screen.findByRole('alert')
    expect(error.textContent).toBe('That username or email is already in use.')
    expect(screen.getByLabelText('Username').value).toBe('Jacky')
})

// Sign-up rules and server messages
function startSignup(password = 'test-password') {
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }))
    fireEvent.change(screen.getByLabelText('Username'), {
        target: { value: 'Jacky' },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'jacky@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: password },
    })
}

test('Testing signup needs a password of at least 8 characters', () => {
    let requests = 0
    globalThis.fetch = async () => {
        requests++
        return { status: 201 }
    }
    render(<LoginPage />)
    startSignup('short')
    fireEvent.click(screen.getByRole('checkbox', { name: /at least 13/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert').textContent).toBe(
        'Password must be at least 8 characters.'
    )
    expect(requests).toBe(0)
})

test('Testing signup needs the age and privacy confirmation', () => {
    let requests = 0
    globalThis.fetch = async () => {
        requests++
        return { status: 201 }
    }
    render(<LoginPage />)
    startSignup()
    expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe(
        '/privacy.html'
    )
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByRole('alert').textContent).toBe(
        'Confirm you are at least 13 and accept the Privacy Policy.'
    )
    expect(requests).toBe(0)
})

test('Testing login sends the email in lower case', async () => {
    let body = null
    globalThis.fetch = async (url, options) => {
        body = JSON.parse(options.body)
        return { status: 401 }
    }
    render(<LoginPage onLogin={() => {}} />)
    fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: '  Jacky@Example.com ' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
        target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await screen.findByRole('alert')
    expect(body.email).toBe('jacky@example.com')
})

test('Testing too many attempts shows the wait time from the server', async () => {
    globalThis.fetch = async () => ({
        status: 429,
        text: async () => 'Too many attempts. Try again in 15 minutes.',
    })
    render(<LoginPage onLogin={() => {}} />)
    enterCredentials()
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
        'Too many attempts. Try again in 15 minutes.'
    )
})

test('Testing a rejected signup shows the reason from the server', async () => {
    globalThis.fetch = async () => ({
        status: 400,
        text: async () => 'Enter a valid email address.',
    })
    render(<LoginPage />)
    startSignup()
    fireEvent.click(screen.getByRole('checkbox', { name: /at least 13/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
        'Enter a valid email address.'
    )
})
