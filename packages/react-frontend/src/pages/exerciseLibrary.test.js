import { expect, test } from '@jest/globals'
import { EXERCISES, exerciseTargets, findExercise, trackingFields } from './exerciseLibrary'

test('Testing all 100 catalog exercises have distinct IDs and one primary muscle', () => {
    expect(EXERCISES.length).toBe(100)
    expect(new Set(EXERCISES.map((exercise) => exercise.id)).size).toBe(100)
    expect(EXERCISES.every((exercise) => exercise.muscleGroups.primary.length === 1)).toBe(true)
})

test('Testing a typed catalog name matches regardless of case or spaces', () => {
    expect(findExercise('  PLANK ').id).toBe('ex-076')
    expect(findExercise('My custom exercise')).toBeUndefined()
})

test('Testing cardio and assisted pull-ups use different tracking fields', () => {
    const run = findExercise('Outdoor running')
    const pullUp = findExercise('Assisted pull-up')

    expect(trackingFields(run).map(({ key }) => key)).toEqual(['durationMin', 'distanceKm'])
    expect(trackingFields(pullUp).map(({ key }) => key)).toEqual(['sets', 'reps', 'assistanceWeight'])
})

test('Testing a target displays an entered zero load and hides empty fields', () => {
    expect(exerciseTargets({ name: 'Push-up', trackingFormat: 'bodyweight_reps', weight: 0 }))
        .toBe('0 lb load')
    expect(exerciseTargets({ name: 'Plank', trackingFormat: 'timed_hold', durationSec: '' }))
        .toBe('')
})
