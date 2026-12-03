import './LoginPage.css'
import { useState } from 'react'
import { API_URL } from '../apiConfig'

const PASSWORD_MIN = 8

// The plain-text reason the server gave, if any.
async function serverMessage(response) {
    try {
        return (await response.text()).slice(0, 200)
    } catch {
        return ''
    }
}

function LoginPage({ onLogin }) {
    const [isSigningUp, setIsSigningUp] = useState(false)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [username, setUsername] = useState('')
    const [acceptedTerms, setAcceptedTerms] = useState(false)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')
    const [successMessage, setSuccessMessage] = useState('')
    function handleSubmit(event) {
        event.preventDefault()

        if (isSubmitting) return

        setErrorMessage('')
        setSuccessMessage('')

        if (isSigningUp && !username.trim()) {
            setErrorMessage('Enter a username.')
            return
        }

        if (isSigningUp && password.length < PASSWORD_MIN) {
            setErrorMessage(`Password must be at least ${PASSWORD_MIN} characters.`)
            return
        }

        if (isSigningUp && !acceptedTerms) {
            setErrorMessage(
                'Confirm you are at least 13 and accept the Privacy Policy.'
            )
            return
        }

        const endpoint = isSigningUp ? '/users' : '/auth/login'

        const payload = isSigningUp
            ? {
                  username: username.trim(),
                  email: email.trim().toLowerCase(),
                  password,
                  acceptedTerms,
              }
            : {
                  email: email.trim().toLowerCase(),
                  password,
              }

        setIsSubmitting(true)

        return fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(10000),
        })
            .then(async (response) => {
                if (response.status === 429) {
                    throw new Error(
                        (await serverMessage(response)) ||
                            'Too many attempts. Please wait and try again.'
                    )
                }

                if (response.status === 409) {
                    throw new Error('That username or email is already in use.')
                }

                if (response.status === 401 || response.status === 404) {
                    throw new Error('Incorrect email or password.')
                }

                if (response.status === 400) {
                    // The server explains what is wrong, such as a short password.
                    const reason = await serverMessage(response)
                    throw new Error(reason || 'Fill in every field and try again.')
                }

                if (response.status !== 200 && response.status !== 201) {
                    throw new Error('The request failed. Please try again.')
                }

                setPassword('')

                if (isSigningUp) {
                    setIsSigningUp(false)
                    setUsername('')
                    setAcceptedTerms(false)
                    setSuccessMessage('Account created. Log in to continue.')
                } else {
                    return response.json().then(onLogin)
                }
            })
            .catch((error) => {
                if (error.name === 'TimeoutError') {
                    setErrorMessage(
                        'The server took too long to respond. Please try again.'
                    )
                } else if (error instanceof TypeError) {
                    setErrorMessage(
                        'Could not connect to the server. Please try again.'
                    )
                } else {
                    setErrorMessage(error.message)
                }
            })
            .finally(() => {
                setIsSubmitting(false)
            })
    }
    return (
        <main className="login-page">
            <section className="login-card">
                <p className="login-brand">FORMFLOW</p>

                <h1>
                    {isSigningUp ? 'Create your account.' : 'Welcome back.'}
                </h1>

                <p className="login-subtitle">
                    {isSigningUp
                        ? "A decision you'll never regret. Start training now!"
                        : 'Plan your training. Track your progress.'}
                </p>
                <form className="login-form" onSubmit={handleSubmit}>
                    {isSigningUp && (
                        <>
                            <label htmlFor="username">Username</label>
                            <input
                                id="username"
                                name="username"
                                type="text"
                                maxLength={30}
                                autoCapitalize="none"
                                value={username}
                                onChange={(event) =>
                                    setUsername(event.target.value)
                                }
                                disabled={isSubmitting}
                                required
                            />
                        </>
                    )}
                    <label htmlFor="email">Email</label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={254}
                        value={email}
                        onChange={(event) =>
                            setEmail(event.target.value)
                        }
                        required
                    />

                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete={
                            isSigningUp
                                ? 'new-password'
                                : 'current-password'
                        }
                        value={password}
                        onChange={(event) =>
                            setPassword(event.target.value)
                        }
                        minLength={isSigningUp ? PASSWORD_MIN : undefined}
                        maxLength={72}
                        aria-describedby={
                            isSigningUp ? 'password-hint' : undefined
                        }
                        required
                    />
                    {isSigningUp && (
                        <p id="password-hint" className="field-hint">
                            At least {PASSWORD_MIN} characters.
                        </p>
                    )}

                    {isSigningUp && (
                        <label className="consent" htmlFor="accept-terms">
                            <input
                                id="accept-terms"
                                type="checkbox"
                                checked={acceptedTerms}
                                onChange={(event) =>
                                    setAcceptedTerms(event.target.checked)
                                }
                                disabled={isSubmitting}
                            />
                            <span>
                                I am at least 13 years old and agree to the{' '}
                                <a
                                    href="/privacy.html"
                                    target="_blank"
                                    rel="noopener"
                                >
                                    Privacy Policy
                                </a>
                                .
                            </span>
                        </label>
                    )}

                    <button type="submit" disabled={isSubmitting}>
                        {isSubmitting
                            ? 'Please wait...'
                            : isSigningUp
                              ? 'Create account'
                              : 'Log in'}
                    </button>

                    {errorMessage && (
                        <p className="form-error" role="alert">
                            {errorMessage}
                        </p>
                    )}

                    {successMessage && (
                        <p className="form-success" role="status">
                            {successMessage}
                        </p>
                    )}
                </form>
                <p className="auth-switch">
                    {isSigningUp
                        ? 'Already have an account?'
                        : 'New to FormFlow?'}{' '}
                    <button
                        type="button"
                        onClick={() =>
                            setIsSigningUp((current) => !current)
                        }
                    >
                        {isSigningUp ? 'Log in' : 'Sign up'}
                    </button>
                </p>
            </section>
        </main>
    )
}

export default LoginPage
