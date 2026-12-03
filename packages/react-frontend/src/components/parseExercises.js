// Checks the rows and returns { exercises } with numbers, or { error }.
export function parseExercises(rows, { requireOne = false } = {}) {
    if (requireOne && rows.length === 0) return { error: 'Add at least one exercise.' }
    const exercises = []
    for (const [index, row] of rows.entries()) {
        const name = row.name.trim()
        if (!name) return { error: `Enter a name for exercise ${index + 1}.` }
        const sets = Number(row.sets)
        const reps = Number(row.reps)
        const weight = row.weight === '' ? 0 : Number(row.weight)
        if (!Number.isInteger(sets) || sets < 1 || sets > 50) {
            return { error: `Sets for ${name} must be a whole number from 1 to 50.` }
        }
        if (!Number.isInteger(reps) || reps < 1 || reps > 1000) {
            return { error: `Reps for ${name} must be a whole number from 1 to 1000.` }
        }
        if (!Number.isFinite(weight) || weight < 0 || weight > 10000) {
            return { error: `Weight for ${name} must be from 0 to 10000 lb.` }
        }
        exercises.push({ name, sets, reps, weight })
    }
    return { exercises }
}
