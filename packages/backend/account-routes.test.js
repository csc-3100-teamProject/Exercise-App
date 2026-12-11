import User from './user.js'
import Workout from './workout.js'
import Routine from './routines.js'
import Friendship from './friendship.js'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcrypt'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { beforeAll, afterEach, afterAll, test, expect } from '@jest/globals'
import app from './backend.js'
import request from 'supertest'

let mongoServer

beforeAll(async () => {
    process.env.TOKEN_SECRET ??= 'test-secret'
    // Behave as on Azure, where the caller's address comes from X-Forwarded-For.
    app.set('trust proxy', 1)
    mongoServer = await MongoMemoryServer.create()
    await mongoose.connect(mongoServer.getUri())
}, 120000)

afterEach(async () => {
    await mongoose.connection.db.dropDatabase()
})

afterAll(async () => {
    await mongoose.disconnect()
    await mongoServer.stop()
})

const as = (user) => ({
    Authorization: `Bearer ${jwt.sign(
        { id: user._id.toString(), username: user.username },
        process.env.TOKEN_SECRET
    )}`,
})

// Each test uses its own client address so the attempt limits do not carry over.
let address = 0
const from = () => `10.0.0.${++address}`

function signUp(body, ip = from()) {
    return request(app)
        .post('/users')
        .set('X-Forwarded-For', ip)
        .send({
            username: 'sam',
            email: 'sam@example.com',
            password: 'longenough',
            acceptedTerms: true,
            ...body,
        })
}

function logIn(email, password, ip) {
    return request(app)
        .post('/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email, password })
}

// Sign-up rules
test('sign-up stores the email in lower case and records consent', async () => {
    const response = await signUp({ email: '  Sam@Example.COM ' })
    expect(response.status).toBe(201)
    const user = await User.findOne()
    expect(user.email).toBe('sam@example.com')
    expect(user.termsAcceptedAt).toBeInstanceOf(Date)
})

test('sign-up rejects a short password, a bad email and missing consent', async () => {
    const short = await signUp({ password: 'short' })
    expect(short.status).toBe(400)
    expect(short.text).toBe('Password must be at least 8 characters.')

    const badEmail = await signUp({ email: 'not-an-email' })
    expect(badEmail.status).toBe(400)
    expect(badEmail.text).toBe('Enter a valid email address.')

    const noConsent = await signUp({ acceptedTerms: false })
    expect(noConsent.status).toBe(400)
    expect(noConsent.text).toMatch(/Privacy Policy/)

    expect(await User.countDocuments()).toBe(0)
})

test('the same email in different case cannot sign up twice', async () => {
    expect((await signUp({})).status).toBe(201)
    const again = await signUp({ username: 'sam2', email: 'SAM@example.com' })
    expect(again.status).toBe(409)
    expect(await User.countDocuments()).toBe(1)
})

// Logging in
test('login ignores the case of the email', async () => {
    await signUp({})
    const response = await logIn('Sam@Example.com', 'longenough', from())
    expect(response.status).toBe(200)
    expect(response.body.username).toBe('sam')
})

test('an older account saved with capitals in its email can still log in', async () => {
    // Saved directly, bypassing the schema, as accounts made before this change were.
    await User.collection.insertOne({
        username: 'legacy',
        email: 'Legacy.User+gym@Example.com',
        password: await bcrypt.hash('longenough', 4),
    })
    const response = await logIn('legacy.user+gym@example.com', 'longenough', from())
    expect(response.status).toBe(200)
    expect(response.body.username).toBe('legacy')
})

test('an email lookup treats regex characters literally', async () => {
    await signUp({})
    const response = await logIn('.*@example.com', 'longenough', from())
    expect(response.status).toBe(401)
})

test('ten wrong passwords lock that email for 15 minutes from that address', async () => {
    await signUp({})
    const ip = from()
    for (let i = 0; i < 10; i++) {
        expect((await logIn('sam@example.com', 'wrong-password', ip)).status).toBe(401)
    }
    const locked = await logIn('sam@example.com', 'longenough', ip)
    expect(locked.status).toBe(429)
    expect(Number(locked.headers['retry-after'])).toBeGreaterThan(800)
    expect(locked.text).toMatch(/Try again in 15 minutes/)

    // Another address is not affected.
    expect((await logIn('sam@example.com', 'longenough', from())).status).toBe(200)
}, 30000)

test('a successful login clears earlier failures', async () => {
    await signUp({})
    const ip = from()
    for (let i = 0; i < 9; i++) await logIn('sam@example.com', 'wrong-password', ip)
    expect((await logIn('sam@example.com', 'longenough', ip)).status).toBe(200)
    for (let i = 0; i < 9; i++) {
        expect((await logIn('sam@example.com', 'wrong-password', ip)).status).toBe(401)
    }
}, 30000)

test('one address can create at most ten accounts an hour', async () => {
    const ip = from()
    for (let i = 0; i < 10; i++) {
        const response = await signUp({ username: `u${i}`, email: `u${i}@example.com` }, ip)
        expect(response.status).toBe(201)
    }
    const blocked = await signUp({ username: 'u10', email: 'u10@example.com' }, ip)
    expect(blocked.status).toBe(429)
}, 30000)

// Protecting personal data
test('the user list needs a login and never includes emails', async () => {
    const me = await User.create({ username: 'jordan', email: 'j@example.com', password: 'x' })
    expect((await request(app).get('/users')).status).toBe(401)
    const list = await request(app).get('/users').set(as(me))
    expect(list.status).toBe(200)
    expect(list.body).toEqual([expect.objectContaining({ username: 'jordan' })])
    expect(JSON.stringify(list.body)).not.toContain('j@example.com')
})

test("a user's account details are only visible to that user", async () => {
    const me = await User.create({ username: 'jordan', email: 'j@example.com', password: 'x' })
    const other = await User.create({ username: 'alex', email: 'a@example.com', password: 'x' })
    expect((await request(app).get(`/users/${me._id}`)).status).toBe(401)
    expect((await request(app).get(`/users/${me._id}`).set(as(other))).status).toBe(403)
    const own = await request(app).get(`/users/${me._id}`).set(as(me))
    expect(own.body.email).toBe('j@example.com')
})

// Deleting and exporting an account
async function userWithData() {
    const me = await User.create({ username: 'jordan', email: 'j@example.com', password: 'x' })
    const friend = await User.create({ username: 'alex', email: 'a@example.com', password: 'x' })
    await Workout.create({
        userId: me._id,
        name: 'Leg day',
        category: 'Strength',
        date: '2026-10-27',
        durationMin: 30,
        completed: true,
        exercises: [{ name: 'Squat', sets: 3, reps: 8, weight: 100 }],
    })
    await Routine.create({
        userId: me._id,
        name: 'Push',
        category: 'Strength',
        exercises: [{ name: 'Bench press', sets: 3, reps: 8 }],
    })
    await Friendship.create({ requester: me._id, recipient: friend._id, status: 'accepted' })
    return { me, friend }
}

test('deleting an account removes its workouts, routines and friendships', async () => {
    const { me, friend } = await userWithData()
    const response = await request(app).delete(`/users/${me._id}`).set(as(me))
    expect(response.status).toBe(204)
    expect(await User.findById(me._id)).toBeNull()
    expect(await Workout.countDocuments({ userId: me._id })).toBe(0)
    expect(await Routine.countDocuments({ userId: me._id })).toBe(0)
    expect(await Friendship.countDocuments()).toBe(0)
    expect(await User.findById(friend._id)).not.toBeNull()
})

test('another user cannot delete the account', async () => {
    const { me, friend } = await userWithData()
    expect((await request(app).delete(`/users/${me._id}`).set(as(friend))).status).toBe(403)
    expect(await User.findById(me._id)).not.toBeNull()
})

test('the data export includes everything except the password', async () => {
    const { me, friend } = await userWithData()
    const response = await request(app).get(`/users/${me._id}/export`).set(as(me))
    expect(response.status).toBe(200)
    expect(response.headers['content-disposition']).toMatch(/attachment/)
    expect(response.body.account).toMatchObject({ username: 'jordan', email: 'j@example.com' })
    expect(response.body.account.password).toBeUndefined()
    expect(response.body.workouts).toEqual([expect.objectContaining({ name: 'Leg day' })])
    expect(response.body.routines).toEqual([expect.objectContaining({ name: 'Push' })])
    expect(response.body.friendships).toEqual([
        expect.objectContaining({ requester: 'jordan', recipient: 'alex', status: 'accepted' }),
    ])
    expect((await request(app).get(`/users/${me._id}/export`).set(as(friend))).status).toBe(403)
})

// Headers
test('responses carry security headers and no X-Powered-By', async () => {
    const response = await request(app).post('/auth/login').send({})
    expect(response.headers['x-powered-by']).toBeUndefined()
    expect(response.headers['content-security-policy']).toMatch(/script-src 'self'/)
    expect(response.headers['x-content-type-options']).toBe('nosniff')
    expect(response.headers['x-frame-options']).toBe('DENY')
    expect(response.headers['strict-transport-security']).toMatch(/max-age=/)
})

test('other websites are not allowed to call the API from a browser', async () => {
    const outside = await request(app).post('/auth/login').set('Origin', 'https://evil.example').send({})
    expect(outside.headers['access-control-allow-origin']).toBeUndefined()
    const dev = await request(app).post('/auth/login').set('Origin', 'http://localhost:5173').send({})
    expect(dev.headers['access-control-allow-origin']).toBe('http://localhost:5173')
})
