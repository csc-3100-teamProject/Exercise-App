import { describe, expect, test } from '@jest/globals'
import {
    allowedOrigins,
    clientIp,
    createAttemptLimiter,
    normalizeEmail,
    signupError,
} from './security.js'

const valid = {
    username: 'sam',
    email: 'sam@example.com',
    password: 'longenough',
    acceptedTerms: true,
}

describe('signupError', () => {
    test('accepts a valid sign-up', () => {
        expect(signupError(valid)).toBe('')
    })

    test.each([
        ['abc', 'Enter a valid email address.'],
        ['sam@', 'Enter a valid email address.'],
        ['sam@example', 'Enter a valid email address.'],
        ['sam @example.com', 'Enter a valid email address.'],
        [`${'a'.repeat(250)}@x.com`, 'Enter a valid email address.'],
    ])('rejects the email %j', (email, message) => {
        expect(signupError({ ...valid, email })).toBe(message)
    })

    test('requires at least 8 password characters', () => {
        expect(signupError({ ...valid, password: '1234567' })).toBe(
            'Password must be at least 8 characters.'
        )
        expect(signupError({ ...valid, password: '12345678' })).toBe('')
    })

    test('rejects passwords longer than bcrypt can check', () => {
        expect(signupError({ ...valid, password: 'a'.repeat(72) })).toBe('')
        expect(signupError({ ...valid, password: 'a'.repeat(73) })).toMatch(/at most 72/)
    })

    test('requires the age and privacy confirmation', () => {
        expect(signupError({ ...valid, acceptedTerms: undefined })).toMatch(/13/)
        expect(signupError({ ...valid, acceptedTerms: 'yes' })).toMatch(/13/)
    })

    test('limits username length', () => {
        expect(signupError({ ...valid, username: 'a'.repeat(31) })).toMatch(/30/)
    })
})

test('normalizeEmail trims and lowercases', () => {
    expect(normalizeEmail('  Sam@Example.COM ')).toBe('sam@example.com')
})

test('clientIp drops the port Azure adds to IPv4 addresses', () => {
    expect(clientIp({ ip: '203.0.113.5:51234' })).toBe('203.0.113.5')
    expect(clientIp({ ip: '203.0.113.5' })).toBe('203.0.113.5')
    expect(clientIp({ ip: '::1' })).toBe('::1')
})

test('allowedOrigins includes local development and CORS_ORIGINS', () => {
    const origins = allowedOrigins({ CORS_ORIGINS: 'https://a.example, https://b.example' })
    expect(origins).toContain('http://localhost:5173')
    expect(origins).toContain('https://a.example')
    expect(origins).toContain('https://b.example')
})

test('the attempt limiter blocks after the maximum and unblocks after the window', () => {
    let time = 0
    const limiter = createAttemptLimiter({ max: 3, windowMs: 60000, now: () => time })
    for (let i = 0; i < 3; i++) {
        expect(limiter.retryAfter('k')).toBe(0)
        limiter.hit('k')
    }
    expect(limiter.retryAfter('k')).toBe(60)
    expect(limiter.retryAfter('other')).toBe(0)
    time = 30000
    expect(limiter.retryAfter('k')).toBe(30)
    time = 60000
    expect(limiter.retryAfter('k')).toBe(0)
})

test('the attempt limiter can be reset', () => {
    const limiter = createAttemptLimiter({ max: 1, windowMs: 60000 })
    limiter.hit('k')
    expect(limiter.retryAfter('k')).toBeGreaterThan(0)
    limiter.reset('k')
    expect(limiter.retryAfter('k')).toBe(0)
})
