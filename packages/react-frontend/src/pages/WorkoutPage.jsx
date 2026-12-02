import { useState } from 'react'
import './WorkoutPage.css'
import { EXERCISES } from './exerciseLibrary'
import { readyToFinish, setFields, setValues, startExercise } from './workoutSession'

const CATEGORIES = ['Strength', 'Cardio', 'Mobility']

export function LoggedSets({ exercises = [] }) {
    const logged = exercises.filter((exercise) => exercise?.setLogs?.length)
    if (!logged.length) return null

    return (
        <details className="logged-sets">
            <summary>View logged sets</summary>
            {logged.map((exercise, index) => (
                <div key={index}>
                    <strong>{exercise.name}</strong>
                    <ol>
                        {exercise.setLogs.map((set, i) => (
                            <li key={i}>
                                {setFields(exercise)
                                    .filter(({ key }) => set[key] != null)
                                    .map(({ key, unit }) => `${set[key]} ${unit}`)
                                    .join(' · ')}
                            </li>
                        ))}
                    </ol>
                </div>
            ))}
        </details>
    )
}

function WorkoutPage({ session, onChange, onBack, onDiscard, onFinish, storageError }) {
    const [exerciseName, setExerciseName] = useState('')
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const [discard, setDiscard] = useState(false)
    const { exercises } = session
    const total = exercises.reduce((sum, exercise) => sum + exercise.rows.length, 0)
    const logged = exercises.reduce((sum, exercise) =>
        sum + exercise.rows.filter((row) => row.logged).length, 0)
    const canFinish = session.name.trim() && readyToFinish(exercises)

    function change(changes) {
        onChange({ ...session, ...changes })
        setError('')
    }

    function updateExercise(index, updated) {
        change({ exercises: exercises.map((exercise, i) => i === index ? updated : exercise) })
    }

    function updateRow(index, rowIndex, changes) {
        const exercise = exercises[index]
        const rows = exercise.rows.map((row, i) => i === rowIndex ? { ...row, ...changes } : row)
        updateExercise(index, { ...exercise, rows })
    }

    function addExercise(event) {
        event.preventDefault()
        if (!exerciseName.trim()) return
        change({ exercises: [...exercises, startExercise({ name: exerciseName })] })
        setExerciseName('')
    }

    function logSet(exercise, index, row, rowIndex) {
        if (!setValues(exercise, row)) {
            setError(`Enter valid values for set ${rowIndex + 1} of ${exercise.name}.`)
            return
        }
        updateRow(index, rowIndex, { logged: true })
    }

    async function finish() {
        if (!canFinish || saving) return
        setSaving(true)
        setError('')
        try {
            await onFinish(session)
        } catch {
            setError('Could not save your workout. Your sets are still here. Try again.')
        } finally {
            setSaving(false)
        }
    }

    return (
        <main className="workout-session">
            <div className="workout-session-content">
                <header className="workout-session-header">
                    <div>
                        <h1>Workout in progress</h1>
                        <p role="status">{logged} of {total} sets logged</p>
                    </div>
                    <button type="button" disabled={saving} onClick={onBack}>Back</button>
                </header>

                <div className="session-card">
                    <label>
                        Workout name
                        <input value={session.name} maxLength={80} disabled={saving}
                            onChange={(event) => change({ name: event.target.value })} />
                    </label>
                    <label>
                        Category
                        <select value={session.category} disabled={saving}
                            onChange={(event) => change({ category: event.target.value })}>
                            {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                        </select>
                    </label>
                </div>

                {exercises.map((exercise, index) => (
                    <section className="session-card" key={index} aria-label={exercise.name}>
                        <h2>{exercise.name}</h2>
                        {exercise.rows.map((row, rowIndex) => (
                            <fieldset key={rowIndex} disabled={saving}>
                                <legend>Set {rowIndex + 1}{row.logged ? ' · Logged' : ''}</legend>
                                <div className="session-set-fields">
                                    {setFields(exercise).map(({ key, label, min, max, step }) => (
                                        <label key={key}>
                                            {label}
                                            <input type="number" min={min} max={max} step={step}
                                                disabled={row.logged} value={row[key] ?? ''}
                                                onChange={(event) =>
                                                    updateRow(index, rowIndex, { [key]: event.target.value })} />
                                        </label>
                                    ))}
                                </div>
                                <div className="session-actions">
                                    {row.logged ? (
                                        <button type="button" onClick={() => updateRow(index, rowIndex, { logged: false })}>
                                            Edit set {rowIndex + 1}
                                        </button>
                                    ) : (
                                        <>
                                            <button type="button" className="session-primary"
                                                onClick={() => logSet(exercise, index, row, rowIndex)}>
                                                Log set {rowIndex + 1}
                                            </button>
                                            {exercise.rows.length > 1 && (
                                                <button type="button" onClick={() =>
                                                    updateExercise(index, { ...exercise,
                                                        rows: exercise.rows.filter((_, i) => i !== rowIndex) })}>
                                                    Remove set {rowIndex + 1}
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </fieldset>
                        ))}
                        <div className="session-actions">
                            <button type="button" disabled={saving || exercise.rows.length >= 1000}
                                onClick={() => updateExercise(index, {
                                    ...exercise, rows: [...exercise.rows, {
                                        ...exercise.rows[exercise.rows.length - 1], logged: false,
                                    }],
                                })}>
                                + Add set
                            </button>
                            <button type="button" disabled={saving || exercise.rows.some((row) => row.logged)}
                                onClick={() => change({ exercises: exercises.filter((_, i) => i !== index) })}>
                                Remove exercise
                            </button>
                        </div>
                    </section>
                ))}

                <form className="session-card" onSubmit={addExercise}>
                    <label>
                        Exercise name
                        <input list="session-exercise-library" value={exerciseName} maxLength={80}
                            disabled={saving} onChange={(event) => setExerciseName(event.target.value)} />
                    </label>
                    <datalist id="session-exercise-library">
                        {EXERCISES.map(({ id, name }) => <option key={id} value={name} />)}
                    </datalist>
                    <button type="submit" disabled={saving || !exerciseName.trim()}>+ Add exercise</button>
                </form>

                {(error || storageError) && <p className="session-error" role="alert">{error || storageError}</p>}
                {!canFinish && <p>Enter a workout name and log every set to finish.</p>}
                <div className="session-actions">
                    <button type="button" className="session-primary"
                        disabled={!canFinish || saving} onClick={finish}>
                        {saving ? 'Saving workout…' : 'Finish workout'}
                    </button>
                    {discard ? (
                        <>
                            <button type="button" disabled={saving} onClick={onDiscard}>Discard workout and sets</button>
                            <button type="button" disabled={saving} onClick={() => setDiscard(false)}>Keep workout</button>
                        </>
                    ) : (
                        <button type="button" disabled={saving} onClick={() => setDiscard(true)}>Discard workout</button>
                    )}
                </div>
            </div>
        </main>
    )
}

export default WorkoutPage
