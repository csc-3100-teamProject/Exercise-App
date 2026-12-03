import { useState } from 'react'
import Sheet, { CheckIcon } from './Sheet'
import ExerciseRows from './ExerciseRows'
import { parseExercises } from './parseExercises'
import { findExercise } from '../pages/exerciseLibrary'

const EFFORTS = ['Easy', 'Moderate', 'Hard']

function pad(value) {
    return String(value).padStart(2, '0')
}

// Logs a finished workout for today in one step.
function QuickLogSheet({ onSave, onClose }) {
    const [form, setForm] = useState({
        name: 'Evening training',
        durationMin: '45',
        effort: 'Moderate',
        notes: '',
    })
    const [exercises, setExercises] = useState([
        { name: 'Bench Press', sets: '3', reps: '10', weight: '135' },
    ])
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    function change(event) {
        setForm({ ...form, [event.target.name]: event.target.value })
        setError('')
    }

    async function submit(event) {
        event.preventDefault()
        if (saving) return
        const name = form.name.trim()
        const duration = Number(form.durationMin)
        if (!name) return setError('Enter a workout name.')
        if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
            return setError('Enter a duration from 1 to 1440 minutes.')
        }
        const parsed = parseExercises(exercises, { requireOne: true })
        if (parsed.error) return setError(parsed.error)

        const now = new Date()
        setSaving(true)
        try {
            await onSave({
                name,
                category: 'Strength',
                date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
                time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
                durationMin: duration,
                effort: form.effort,
                notes: form.notes.trim() || undefined,
                completed: true,
                exercises: parsed.exercises.map(({ name: exerciseName, sets, reps, weight }) => {
                    const catalog = findExercise(exerciseName)
                    return {
                        name: catalog?.name || exerciseName,
                        exerciseId: catalog?.id,
                        trackingFormat: weight > 0 ? 'weight_reps' : 'bodyweight_reps',
                        setLogs: Array.from({ length: sets }, () => ({ reps, weight })),
                    }
                }),
            })
            onClose()
        } catch {
            setError('Could not save the workout. Please try again.')
            setSaving(false)
        }
    }

    return (
        <Sheet title="Quick log" onClose={onClose} onSubmit={submit} busy={saving}>
            <label htmlFor="quick-name">Workout name</label>
            <input id="quick-name" name="name" maxLength={80} value={form.name}
                disabled={saving} onChange={change} />

            <label htmlFor="quick-duration">Duration</label>
            <input id="quick-duration" name="durationMin" type="number" inputMode="numeric"
                min="1" max="1440" value={form.durationMin} disabled={saving} onChange={change} />

            <label htmlFor="quick-effort">Effort</label>
            <select id="quick-effort" name="effort" value={form.effort}
                disabled={saving} onChange={change}>
                {EFFORTS.map((effort) => <option key={effort}>{effort}</option>)}
            </select>

            <ExerciseRows
                idPrefix="quick"
                exercises={exercises}
                disabled={saving}
                onChange={(rows) => {
                    setExercises(rows)
                    setError('')
                }}
            />

            <label htmlFor="quick-notes">Notes</label>
            <textarea id="quick-notes" name="notes" maxLength={280}
                placeholder="How did the workout feel?" value={form.notes}
                disabled={saving} onChange={change} />

            {error && <p className="sheet-error" role="alert">{error}</p>}

            <button type="submit" className="sheet-submit" disabled={saving}>
                <CheckIcon />
                {saving ? 'Saving...' : 'Save workout'}
            </button>
        </Sheet>
    )
}

export default QuickLogSheet
