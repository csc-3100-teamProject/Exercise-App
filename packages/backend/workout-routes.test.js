import { afterAll, afterEach, beforeAll, beforeEach, expect, jest, test } from '@jest/globals'
import request from 'supertest'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import { MongoMemoryServer } from 'mongodb-memory-server'
import app from './backend.js'
import User from './user.js'
import services from './user-services.js'

let mongo
let me
let url
let auth
const date = '2026-11-18'
const plan = { name: 'Leg day', date, category: 'Strength', durationMin: 45 }
const sets = [{ reps: 8, weight: 95 }, { reps: 6, weight: 105 }]
const done = { completed: true, exercises: [{ name: 'Squat', setLogs: sets }] }
const routine = {
    name: 'Leg routine', category: 'Strength',
    exercises: [{ name: 'Squat', sets: 2, reps: 8, weight: 95 }],
}

beforeAll(async () => {
    process.env.TOKEN_SECRET = 'route-tests-only'
    mongo = await MongoMemoryServer.create()
    await mongoose.connect(mongo.getUri())
}, 120000)

function headersFor(id) {
    return { Authorization: 'Bearer ' + jwt.sign({ id: String(id) }, process.env.TOKEN_SECRET) }
}

beforeEach(async () => {
    me = await User.create({ username: 'Jordan', email: 'jordan@example.test', password: 'unused' })
    url = '/users/' + me._id
    auth = headersFor(me._id)
})

afterEach(async () => {
    jest.restoreAllMocks()
    if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase()
})

afterAll(async () => {
    await mongoose.disconnect()
    if (mongo) await mongo.stop()
})

test('Testing a scheduled workout stays unfinished until all set data is supplied', async () => {
    const added = await request(app).post(url + '/workouts').set(auth)
        .send({ ...plan, exercises: [{ name: 'Squat', sets: 2, setLogs: sets }] }).expect(201)
    expect(added.body.completed).toBe(false)
    expect(added.body.exercises[0].setLogs).toBeUndefined()
    const path = url + '/workouts/' + added.body._id
    await request(app).patch(path).set(auth).send({ completed: true }).expect(400)
    const unfinished = await request(app).get(url + '/workouts').set(auth).expect(200)
    expect(unfinished.body[0].completed).toBe(false)

    const update = await request(app).patch(path).set(auth)
        .send({ durationMin: null, notes: 'Updated plan' }).expect(200)
    expect(update.body.durationMin).toBeUndefined()
    expect(update.body.notes).toBe('Updated plan')

    const finished = await request(app).patch(path).set(auth).send(done).expect(200)
    expect(finished.body.completed).toBe(true)
    expect(finished.body.exercises[0].setLogs).toEqual(sets)
    await request(app).patch(path).set(auth).send({ name: 'Change history' }).expect(404)
    const home = await request(app).get(url + '/overview?date=' + date).set(auth).expect(200)
    expect(home.body.weeklyGoal.completed).toBe(1)
    expect(home.body.todaysPlan).toEqual([])
    expect(home.body.recentActivity[0].name).toBe(plan.name)
    await request(app).delete(path).set(auth).expect(204)
    await request(app).delete(path).set(auth).expect(404)
})

test('Testing invalid input never creates a completed workout', async () => {
    for (const bad of [
        { completed: 'yes' }, { completed: true, exercises: [] }, { exercises: [null] },
        { completed: true, exercises: [{ name: 'Squat', setLogs: [{ reps: 5 }] }] },
    ]) {
        await request(app).post(url + '/workouts').set(auth).send({ ...plan, ...bad }).expect(400)
    }
    const list = await request(app).get(url + '/workouts').set(auth).expect(200)
    expect(list.body).toEqual([])
})

test('Testing a routine can be created, edited and removed by its owner', async () => {
    const added = await request(app).post(url + '/routines').set(auth).send(routine).expect(201)
    const path = url + '/routines/' + added.body._id
    expect(added.body.userId).toBe(String(me._id))
    const edited = await request(app).put(path).set(auth)
        .send({ ...routine, name: 'Heavy day', durationMin: 35 }).expect(200)
    expect(edited.body._id).toBe(added.body._id)
    const list = await request(app).get(url + '/routines').set(auth).expect(200)
    expect(list.body).toHaveLength(1)
    expect(list.body[0]).toMatchObject({ name: 'Heavy day', durationMin: 35, exercises: routine.exercises })
    await request(app).delete(path).set(auth).expect(204)
    await request(app).delete(path).set(auth).expect(404)
    await request(app).put(path).set(auth).send(routine).expect(404)
})

test('Testing an invalid routine edit leaves the saved routine intact', async () => {
    const added = await request(app).post(url + '/routines').set(auth).send(routine).expect(201)
    const path = url + '/routines/' + added.body._id
    await request(app).post(url + '/routines').set(auth).send({ ...routine, exercises: [] }).expect(400)
    await request(app).put(path).set(auth).send({ ...routine, durationMin: -1 }).expect(400)
    const list = await request(app).get(url + '/routines').set(auth).expect(200)
    expect(list.body).toHaveLength(1)
    expect(list.body[0].durationMin).toBeUndefined()
})

test('Testing missing users, dates and malformed IDs', async () => {
    const absent = new mongoose.Types.ObjectId()
    const missing = '/users/' + absent
    await request(app).get(url + '/overview').set(auth).expect(400)
    await request(app).get(missing + '/overview?date=' + date).set(headersFor(absent)).expect(404)
    await request(app).post(missing + '/routines').set(headersFor(absent)).send(routine).expect(404)
    await request(app).post(missing + '/workouts').set(headersFor(absent)).send(plan).expect(404)
    for (const [method, path] of [
        ['put', '/routines/bad-id'], ['delete', '/routines/bad-id'],
        ['patch', '/workouts/bad-id'], ['delete', '/workouts/bad-id'],
    ]) {
        await request(app)[method](url + path).set(auth).expect(404)
    }
})

test('Testing members cannot edit or delete another member’s workout or routine', async () => {
    const other = await User.create({ username: 'Mae', email: 'mae@example.test', password: 'unused' })
    const otherAuth = headersFor(other._id)
    const otherUrl = '/users/' + other._id
    const w = await request(app).post(url + '/workouts').set(auth).send(plan).expect(201)
    const r = await request(app).post(url + '/routines').set(auth).send(routine).expect(201)
    for (const [method, path, body] of [
        ['patch', '/workouts/' + w.body._id, { name: 'Changed' }],
        ['delete', '/workouts/' + w.body._id, {}],
        ['put', '/routines/' + r.body._id, routine],
        ['delete', '/routines/' + r.body._id, {}],
    ]) {
        await request(app)[method](url + path).set(otherAuth).send(body).expect(403)
        await request(app)[method](otherUrl + path).set(otherAuth).send(body).expect(404)
    }
    const myWorkouts = await request(app).get(url + '/workouts').set(auth).expect(200)
    expect(myWorkouts.body[0].name).toBe(plan.name)
    const myRoutines = await request(app).get(url + '/routines').set(auth).expect(200)
    expect(myRoutines.body[0]._id).toBe(r.body._id)
})

test('Testing the API reports a storage failure instead of confirming a save', async () => {
    const id = new mongoose.Types.ObjectId().toString()
    for (const [method, path, operation] of [
        ['get', '/overview?date=' + date, 'getOverview'],
        ['get', '/workouts', 'findWorkout'], ['post', '/workouts', 'addWorkout'],
        ['patch', '/workouts/' + id, 'updateWorkout'], ['delete', '/workouts/' + id, 'deleteWorkout'],
        ['get', '/routines', 'findRoutines'], ['post', '/routines', 'addRoutine'],
        ['put', '/routines/' + id, 'updateRoutine'], ['delete', '/routines/' + id, 'deleteRoutine'],
    ]) {
        jest.spyOn(services, operation).mockRejectedValueOnce(new Error('Storage offline'))
        await request(app)[method](url + path).set(auth).expect(500)
    }
})

test('Testing an account owner can delete their account once', async () => {
    await request(app).delete(url).set(auth).expect(204)
    expect(await User.findById(me._id)).toBeNull()
    await request(app).delete(url).set(auth).expect(404)
})
