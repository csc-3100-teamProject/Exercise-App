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
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    const result = await screen.findByRole('status')
    expect(result.textContent).toBe('Account created. Log in to continue.')
    expect(request.url.endsWith('/users')).toBe(true)
    expect(JSON.parse(request.body).username).toBe('Jacky')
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
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    const error = await screen.findByRole('alert')
    expect(error.textContent).toBe('That username or email is already in use.')
    expect(screen.getByLabelText('Username').value).toBe('Jacky')
})
