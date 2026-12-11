// Security helpers shared by the routes: response headers, allowed origins,
// attempt limits and sign-up validation.

// Browser protections sent with every response. The app loads its scripts,
// styles, fonts and images only from this server and calls only this API.
export function securityHeaders(req, res, next) {
    res.setHeader(
        'Content-Security-Policy',
        [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data:",
            "font-src 'self' data:",
            "connect-src 'self'",
            "manifest-src 'self'",
            "worker-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ].join('; ')
    )
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    next()
}

// Other sites may not call the API from a browser. The deployed app is served
// from the API's own address, so it needs no entry; local development does.
const DEV_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
]

export function allowedOrigins(env = process.env) {
    const extra = (env.CORS_ORIGINS || '')
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    return [...DEV_ORIGINS, ...extra]
}

// The caller's address. Behind Azure's front end, req.ip comes from
// X-Forwarded-For and may carry a port ("203.0.113.5:51234"), which changes
// on every connection, so drop it.
export function clientIp(req) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown'
    return /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(ip) ? ip.replace(/:\d+$/, '') : ip
}

// Counts attempts per key within a time window, in memory. Enough for a single
// App Service instance; several instances would each keep their own counts.
export function createAttemptLimiter({ max, windowMs, now = () => Date.now() }) {
    const attempts = new Map()

    function current(key) {
        const entry = attempts.get(key)
        if (entry && entry.resetAt <= now()) {
            attempts.delete(key)
            return null
        }
        return entry
    }

    return {
        // Seconds until the key may try again, or 0 when it is not blocked.
        retryAfter(key) {
            const entry = current(key)
            if (!entry || entry.count < max) return 0
            return Math.max(1, Math.ceil((entry.resetAt - now()) / 1000))
        },
        hit(key) {
            if (attempts.size > 10000) {
                for (const [k, entry] of attempts) {
                    if (entry.resetAt <= now()) attempts.delete(k)
                }
            }
            const entry = current(key)
            if (entry) entry.count += 1
            else attempts.set(key, { count: 1, resetAt: now() + windowMs })
        },
        reset(key) {
            attempts.delete(key)
        },
    }
}

export function tooManyAttempts(res, seconds) {
    res.setHeader('Retry-After', String(seconds))
    const minutes = Math.ceil(seconds / 60)
    return res
        .status(429)
        .send(`Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`)
}

// Emails are matched without regard to case and stored in lower case, so
// "Sam@Example.com" and "sam@example.com" are the same account.
export function normalizeEmail(email) {
    return email.trim().toLowerCase()
}

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/

export const PASSWORD_MIN = 8
// bcrypt ignores everything after 72 bytes.
export const PASSWORD_MAX_BYTES = 72

// Returns an error message for an invalid sign-up, or '' when it is valid.
export function signupError({ username, email, password, acceptedTerms }) {
    if (username.trim().length > 30) return 'Username must be 30 characters or fewer.'
    if (email.length > 254 || !EMAIL.test(email)) return 'Enter a valid email address.'
    if (password.length < PASSWORD_MIN) {
        return `Password must be at least ${PASSWORD_MIN} characters.`
    }
    if (Buffer.byteLength(password) > PASSWORD_MAX_BYTES) {
        return `Password must be at most ${PASSWORD_MAX_BYTES} characters.`
    }
    if (acceptedTerms !== true) {
        return 'You must be at least 13 and accept the Privacy Policy to sign up.'
    }
    return ''
}
