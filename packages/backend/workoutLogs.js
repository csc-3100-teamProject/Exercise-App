// The fields that must be supplied for each set in a finished workout.
const formats = {
    weight_reps: ['reps', 'weight'],
    bodyweight_reps: ['reps', 'weight'],
    assistance_reps: ['reps', 'assistanceWeight'],
    timed_hold: ['durationSec'],
    time_distance: ['durationMin', 'distanceKm'],
    time: ['durationMin'],
    weight_distance: ['weight', 'distanceMeters'],
}

const limits = {
    reps: [1, 1000, true],
    weight: [0, 10000],
    assistanceWeight: [0, 10000],
    durationSec: [1, 86400, true],
    durationMin: [0.1, 1440],
    distanceKm: [0.01, 1000],
    distanceMeters: [0.1, 100000],
}

export function invalidWorkout(message) {
    const error = new Error(message)
    error.name = 'ValidationError'
    return error
}

export function loggedExercises(exercises) {
    if (!Array.isArray(exercises) || !exercises.length) {
        throw invalidWorkout('Add at least one exercise before finishing.')
    }

    return exercises.map((exercise) => {
        const { name, exerciseId, trackingFormat = 'weight_reps', setLogs } = exercise ?? {}
        if (typeof name !== 'string' || !name.trim() || !Object.hasOwn(formats, trackingFormat)) {
            throw invalidWorkout('Each exercise needs a name and a valid tracking format.')
        }
        if (!Array.isArray(setLogs) || !setLogs.length || setLogs.length > 1000) {
            throw invalidWorkout('Log at least one set for every exercise.')
        }
        const sets = setLogs.map((set) => {
            const result = {}
            for (const field of formats[trackingFormat]) {
                const [min, max, whole] = limits[field]
                const value = set?.[field] ?? (trackingFormat === 'bodyweight_reps' && field === 'weight' ? 0 : undefined)
                if (!Number.isFinite(value) || value < min || value > max ||
                    (whole && !Number.isInteger(value))) {
                    throw invalidWorkout(`Log a valid ${field} for each set of ${name}.`)
                }
                result[field] = value
            }
            return result
        })
        return { name: name.trim(), exerciseId, trackingFormat, setLogs: sets }
    })
}

// Old workouts store one set count, rep count and weight for the whole exercise.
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
