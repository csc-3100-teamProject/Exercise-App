import { expect, test } from '@jest/globals'
import { loggedExercises, workoutVolume, heaviestSet } from './workoutLogs.js'

test('Testing a logged set saves only the fields for that exercise', () => {
    const logs = loggedExercises([
        { name: ' Push-up ', trackingFormat: 'bodyweight_reps', setLogs: [{ reps: 10 }] },
        { name: 'Plank', trackingFormat: 'timed_hold', setLogs: [{ durationSec: 30, reps: 3 }] },
        { name: 'Bike', trackingFormat: 'time_distance', setLogs: [{ durationMin: 12.5, distanceKm: 3 }] },
    ])
    expect(logs[0]).toMatchObject({ name: 'Push-up', setLogs: [{ reps: 10, weight: 0 }] })
    expect(logs[1].setLogs).toEqual([{ durationSec: 30 }])
    expect(logs[2].setLogs).toEqual([{ durationMin: 12.5, distanceKm: 3 }])
})

test('Testing every exercise needs a name, supported format and at least one valid set', () => {
    for (const exercise of [
        null,
        { name: ' ', setLogs: [{ reps: 3, weight: 50 }] },
        { name: 'Squat', trackingFormat: 'unknown', setLogs: [] },
        { name: 'Squat', setLogs: [] },
        { name: 'Squat', setLogs: [{ reps: 2.5, weight: 50 }] },
        { name: 'Squat', setLogs: [{ reps: 5, weight: -1 }] },
    ]) {
        expect(() => loggedExercises([exercise])).toThrow()
    }
    expect(() => loggedExercises([])).toThrow()
})

test('Testing volume and heaviest set with both new and older workouts', () => {
    const logged = { setLogs: [{ reps: 5, weight: 100 }, { reps: 3, weight: 120 }] }
    const older = { sets: 2, reps: 10, weight: 50 }
    expect(workoutVolume({ exercises: [logged, older, { setLogs: [{ durationSec: 20 }] }] })).toBe(1860)
    expect(heaviestSet(logged)).toBe(120)
    expect(heaviestSet(older)).toBe(50)
    expect(workoutVolume({})).toBe(0)
})
