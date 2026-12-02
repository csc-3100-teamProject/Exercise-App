import { findExercise, trackingFields } from './exerciseLibrary'

export function setFields(exercise) {
    return trackingFields(exercise).filter(({ key }) => key !== 'sets')
}

export function startExercise(plan) {
    const catalog = findExercise(plan.name)
    const exercise = {
        name: catalog?.name || plan.name.trim(),
        exerciseId: catalog?.id || plan.exerciseId,
        trackingFormat: plan.trackingFormat || catalog?.trackingFormat || 'weight_reps',
    }
    const targets = Object.fromEntries(
        setFields(exercise).map(({ key }) => [key, plan[key] ?? ''])
    )
    const count = Number.isInteger(plan.sets) && plan.sets > 0 ? Math.min(plan.sets, 1000) : 1
    return {
        ...exercise,
        rows: Array.from({ length: count }, () => ({ ...targets, logged: false })),
    }
}

export function setValues(exercise, row) {
    const values = {}
    for (const { key, min, max, step } of setFields(exercise)) {
        const optional = exercise.trackingFormat === 'bodyweight_reps' && key === 'weight'
        const missing = row[key] == null || row[key] === ''
        const value = missing ? (optional ? 0 : NaN) : Number(row[key])
        if (!Number.isFinite(value) || value < min || value > max ||
            (step === 1 && !Number.isInteger(value))) return null
        values[key] = value
    }
    return values
}

export function readyToFinish(exercises) {
    return exercises.length > 0 && exercises.every((exercise) =>
        exercise.rows.length > 0 && exercise.rows.every((row) => row.logged && setValues(exercise, row))
    )
}

export function workoutVolume(workout) {
    return (workout.exercises || []).reduce((total, exercise) => {
        if (!exercise) return total
        if (exercise.setLogs?.length) {
            return total + exercise.setLogs.reduce(
                (sum, set) => sum + (set.reps || 0) * (set.weight || 0), 0
            )
        }
        return total + (exercise.sets || 0) * (exercise.reps || 0) * (exercise.weight || 0)
    }, 0)
}

export function heaviestSet(exercise) {
    if (!exercise.setLogs?.length) return exercise.weight || 0
    return exercise.setLogs.reduce((best, set) => Math.max(best, set.weight || 0), 0)
}
