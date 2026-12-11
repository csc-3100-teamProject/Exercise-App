import { expect, test } from '@jest/globals'
import { startExercise, setValues, readyToFinish, workoutVolume, heaviestSet } from './workoutSession'

test('Testing routine targets become separate unlogged sets and custom lifts still work', () => {
    const lift = startExercise({ name: '  barbell bench press ', sets: 2, weight: 95, reps: 8 })
    expect(lift).toMatchObject({ exerciseId: 'ex-001', name: 'Barbell bench press' })
    expect(lift.rows).toEqual([{ reps: 8, weight: 95, logged: false }, { reps: 8, weight: 95, logged: false }])
    lift.rows[0].logged = true
    expect(lift.rows[1].logged).toBe(false)
    expect(readyToFinish([lift])).toBe(false)
    lift.rows[1].logged = true
    expect(readyToFinish([lift])).toBe(true)
    const custom = startExercise({ name: ' Custom lift ' })
    expect(custom).toMatchObject({ name: 'Custom lift', trackingFormat: 'weight_reps' })
    expect(custom.rows).toHaveLength(1)
})

test('Testing the required fields depend on the tracking format', () => {
    expect(setValues({ trackingFormat: 'bodyweight_reps' }, { reps: '10', weight: '' }))
        .toEqual({ reps: 10, weight: 0 })
    expect(setValues({ trackingFormat: 'weight_reps' }, { reps: '10', weight: '' })).toBeNull()
    expect(setValues({ trackingFormat: 'timed_hold' }, { durationSec: '1.5' })).toBeNull()
    expect(setValues({ trackingFormat: 'time_distance' }, { durationMin: '15', distanceKm: '2.5' }))
        .toEqual({ durationMin: 15, distanceKm: 2.5 })
    expect(readyToFinish([])).toBe(false)
    expect(readyToFinish([{ trackingFormat: 'timed_hold', rows: [{ logged: true, durationSec: 0 }] }]))
        .toBe(false)
})

test('Testing progress uses actual sets when present and still supports older workouts', () => {
    const logged = { sets: 99, reps: 99, weight: 99, setLogs: [{ reps: 5, weight: 95 }, { reps: 3, weight: 105 }] }
    const older = { sets: 2, reps: 4, weight: 50 }
    expect(workoutVolume({ exercises: [logged, older] })).toBe(1190)
    expect(heaviestSet(logged)).toBe(105)
    expect(heaviestSet(older)).toBe(50)
    expect(workoutVolume({})).toBe(0)
})
