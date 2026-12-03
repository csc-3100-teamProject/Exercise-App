import BottomNav from '../components/BottomNav'
import Sheet, { CheckIcon } from '../components/Sheet'
import { useState } from 'react'
import './CalendarPage.css'
import { LoggedSets } from './WorkoutPage'

const CATEGORIES = ['Strength', 'Cardio', 'Mobility']



function PlusIcon() {
    return (
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
        </svg>
    )
}

function dateString(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

function parseDate(value) {
    const [year, month, day] = value.split('-').map(Number)
    return new Date(year, month - 1, day)
}

function formatTime(time) {
    if (!time) return 'Any time'
    const [hours, minutes] = time.split(':').map(Number)
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours >= 12 ? 'PM' : 'AM'}`
}

function CalendarPage({
    workouts = [],
    onSaveWorkout,
    onDeleteWorkout,
    onStartWorkout,
    onResumeWorkout,
    onNavigate,
    storageError,
    startWithForm = false,
    routineDraft,
}) {
    const [currentDate, setCurrentDate] = useState(new Date())
    const [selectedDate, setSelectedDate] = useState(new Date())
    const [showForm, setShowForm] = useState(startWithForm || !!routineDraft)
    const [form, setForm] = useState({
        name: routineDraft?.name || '',
        category: routineDraft?.category || 'Strength',
        date: dateString(new Date()),
        time: '18:00',
        durationMin: routineDraft?.durationMin ?? '',
        exercises: routineDraft?.exercises || [],
    })
    const [editing, setEditing] = useState(false)
    const [deleted, setDeleted] = useState(null)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')
    const [saving, setSaving] = useState(false)

    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()
    const today = dateString(new Date())
    const selected = dateString(selectedDate)
    const monthName = currentDate.toLocaleString('default', {
        month: 'long',
        year: 'numeric',
    })
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const firstDay = (new Date(year, month, 1).getDay() + 6) % 7

    const planned = workouts
        .filter((workout) => workout.date === selected)
        .sort((a, b) => (a.time || '').localeCompare(b.time || ''))

    const isSelected = (day) =>
        selectedDate.getDate() === day &&
        selectedDate.getMonth() === month &&
        selectedDate.getFullYear() === year

    function selectDate(date) {
        setSelectedDate(date)
        setShowForm(false)
        setError('')
        setMessage('')
    }

    function changeMonth(amount) {
        if (saving) return
        const next = new Date(year, month + amount, 1)
        setCurrentDate(next)
        selectDate(next)
    }

    function openForm(workout) {
        if (saving) return
        if (workout) {
            setForm({ ...workout })
            setEditing(true)
        } else {
            setForm({
                name: '',
                category: 'Strength',
                date: selected,
                time: '18:00',
                durationMin: '',
            })
            setEditing(false)
        }

        setError('')
        setMessage('')
        setShowForm(true)
    }

    function handleChange(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })
        setError('')
    }

    async function saveWorkout(event) {
        event.preventDefault()
        if (saving) return

        if (!form.name.trim()) {
            setError('Enter a workout name.')
            return
        }

        const date = parseDate(form.date)

        if (
            dateString(date) !== form.date ||
            form.date < '1900-01-01' ||
            form.date > '2100-12-31'
        ) {
            setError('Choose a valid date between 1900 and 2100.')
            return
        }

        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.time)) {
            setError('Choose a valid time.')
            return
        }

        const duration = form.durationMin ? Number(form.durationMin) : undefined
        if (
            duration !== undefined &&
            (!Number.isInteger(duration) || duration < 1 || duration > 1440)
        ) {
            setError(
                'Enter a duration between 1 and 1440 minutes, or leave it blank.'
            )
            return
        }
        setSaving(true)
        setError('')
        setMessage('')
        try {
            await onSaveWorkout({
                ...form,
                name: form.name.trim(),
                durationMin: duration,
                completed: form.completed || false,
                exercises: form.exercises || [],
            })
            setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1))
            setSelectedDate(date)
            setShowForm(false)
            setMessage(editing ? 'Workout updated.' : 'Workout scheduled.')
        } catch {
            setError('Could not save the workout. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    async function removeWorkout(workout) {
        if (saving) return
        setSaving(true)
        setError('')
        setMessage('')
        try {
            await onDeleteWorkout(workout.id || workout._id)
            setDeleted(workout.completed ? null : workout)
            setShowForm(false)
            setMessage('Workout deleted.')
        } catch {
            setError('Could not delete the workout. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    async function undoDelete() {
        if (saving) return
        setSaving(true)
        setError('')
        setMessage('')
        try {
            const restored = { ...deleted }
            delete restored.id
            delete restored._id
            await onSaveWorkout(restored)
            const date = parseDate(deleted.date)
            setCurrentDate(new Date(date.getFullYear(), date.getMonth(), 1))
            selectDate(date)
            setDeleted(null)
            setMessage('Workout restored.')
        } catch {
            setError('Could not restore the workout. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    const selectedLabel = selectedDate.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
    })

    return (
        <div className="calendar-page">
            <div className="calendar-container">
                <header className="calendar-top">
                    <h1>Calendar</h1>
                    <button
                        type="button"
                        className="calendar-add"
                        aria-label="Schedule a workout"
                        aria-expanded={showForm}
                        disabled={saving}
                        onClick={() => openForm()}
                    >
                        <PlusIcon />
                    </button>
                </header>

                {storageError && !showForm && (
                    <p className="calendar-error" role="alert">
                        {storageError}
                    </p>
                )}

                {onResumeWorkout && (
                    <button type="button" className="calendar-resume" onClick={onResumeWorkout}>
                        Workout in progress · Resume
                    </button>
                )}

                <div className="calendar-month">
                    <button
                        type="button"
                        aria-label="Previous month"
                        disabled={saving}
                        onClick={() => changeMonth(-1)}
                    >
                        ‹
                    </button>
                    <h2 aria-live="polite">{monthName}</h2>
                    <button
                        type="button"
                        aria-label="Next month"
                        disabled={saving}
                        onClick={() => changeMonth(1)}
                    >
                        ›
                    </button>
                </div>

                <div className="calendar-card">
                    <div className="calendar-grid">
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                            <div className="calendar-weekday" key={day}>
                                {day}
                            </div>
                        ))}

                        {Array.from({ length: firstDay }, (_, i) => (
                            <div className="calendar-blank" key={`empty-${i}`} aria-hidden="true" />
                        ))}

                        {Array.from({ length: daysInMonth }, (_, i) => {
                            const day = i + 1
                            const date = new Date(year, month, day)
                            const dayKey = dateString(date)
                            const onDay = workouts.filter((workout) => workout.date === dayKey)
                            const kinds = [
                                ...(onDay.some((workout) => workout.completed) ? ['completed'] : []),
                                ...CATEGORIES.filter((category) =>
                                    onDay.some((workout) => !workout.completed && workout.category === category)
                                ).map((category) => category.toLowerCase()),
                            ]

                            let dayClass = 'calendar-day'
                            if (isSelected(day)) dayClass += ' selected'
                            if (dayKey === today) dayClass += ' today'

                            return (
                                <button
                                    type="button"
                                    key={day}
                                    disabled={saving}
                                    className={dayClass}
                                    aria-pressed={isSelected(day)}
                                    aria-current={dayKey === today ? 'date' : undefined}
                                    aria-label={`${date.toLocaleDateString('en-US', {
                                        month: 'long',
                                        day: 'numeric',
                                        year: 'numeric',
                                    })}, ${onDay.length} workouts`}
                                    onClick={() => selectDate(date)}
                                >
                                    <span className="calendar-number">{day}</span>
                                    <span className="calendar-dots" aria-hidden="true">
                                        {kinds.map((kind) => (
                                            <i key={kind} className={`calendar-dot ${kind}`} />
                                        ))}
                                    </span>
                                </button>
                            )
                        })}

                        {Array.from({ length: (7 - ((firstDay + daysInMonth) % 7)) % 7 }, (_, i) => (
                            <div className="calendar-blank" key={`end-${i}`} aria-hidden="true" />
                        ))}
                    </div>
                </div>

                <div className="calendar-legend">
                    {['Completed', ...CATEGORIES].map((kind) => (
                        <span key={kind}>
                            <i className={`calendar-dot ${kind.toLowerCase()}`} aria-hidden="true" />
                            {kind}
                        </span>
                    ))}
                    <button
                        type="button"
                        className="calendar-link"
                        disabled={saving}
                        onClick={() => {
                            setCurrentDate(new Date())
                            selectDate(new Date())
                        }}
                    >
                        Today
                    </button>
                </div>

                {error && !showForm && (
                    <p className="calendar-error" role="alert">
                        {error}
                    </p>
                )}

                {message && (
                    <p className="calendar-message" role="status">
                        {message}
                        {deleted && (
                            <>
                                {' '}
                                <button
                                    type="button"
                                    className="calendar-link"
                                    disabled={saving}
                                    onClick={undoDelete}
                                >
                                    Undo
                                </button>
                            </>
                        )}
                    </p>
                )}

                <section className="calendar-plan" aria-labelledby="selected-day">
                    <p className="calendar-eyebrow">Selected day</p>
                    <h2 id="selected-day" aria-live="polite">
                        {selectedLabel}
                    </h2>

                    {planned.length === 0 && (
                        <div className="calendar-empty">
                            <strong>Nothing planned</strong>
                            <p>Use this as a rest day or schedule a session.</p>
                            <button
                                type="button"
                                className="calendar-secondary"
                                disabled={saving}
                                onClick={() => openForm()}
                            >
                                Add workout
                            </button>
                        </div>
                    )}

                    {planned.map((workout) => (
                        <article className="calendar-workout" key={workout.id || workout._id}>
                            <h3>{workout.name}</h3>
                            <p>
                                {formatTime(workout.time)}
                                {workout.durationMin > 0 ? ` · ${workout.durationMin} Min` : ''}
                                {` · ${workout.category}`}
                                {workout.completed ? ' · Completed' : ''}
                            </p>
                            {workout.exercises?.length > 0 && !workout.completed && (
                                <p>{workout.exercises.map((exercise) => exercise.name).join(', ')}</p>
                            )}

                            {workout.completed && <LoggedSets exercises={workout.exercises} />}

                            <div className="calendar-actions">
                                {!workout.completed && (
                                    <>
                                        {!onResumeWorkout && (
                                            <button type="button" className="calendar-complete"
                                                disabled={saving || workout.date > today || !onStartWorkout}
                                                onClick={() => onStartWorkout(workout)}>
                                                Start workout
                                            </button>
                                        )}
                                        <button type="button" className="calendar-link"
                                            disabled={saving} onClick={() => openForm(workout)}>
                                            Edit
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    className="calendar-delete"
                                    disabled={saving}
                                    onClick={() => {
                                        if (!workout.completed || window.confirm('Delete this finished workout and its log?')) {
                                            removeWorkout(workout)
                                        }
                                    }}
                                >
                                    Delete
                                </button>
                            </div>
                        </article>
                    ))}
                </section>
            </div>

            {showForm && (
                <Sheet
                    title={editing ? 'Edit workout' : 'Schedule workout'}
                    onClose={() => {
                        setShowForm(false)
                        setError('')
                    }}
                    onSubmit={saveWorkout}
                    busy={saving}
                >
                    <label htmlFor="workout-name">Workout name</label>
                    <input
                        id="workout-name"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        maxLength={80}
                        disabled={saving}
                        autoFocus
                        required
                    />

                    <label htmlFor="workout-category">Category</label>
                    <select
                        id="workout-category"
                        name="category"
                        value={form.category}
                        disabled={saving}
                        onChange={handleChange}
                    >
                        {CATEGORIES.map((category) => (
                            <option key={category}>{category}</option>
                        ))}
                    </select>

                    <label htmlFor="workout-date">Date</label>
                    <input
                        id="workout-date"
                        type="date"
                        name="date"
                        value={form.date}
                        disabled={saving}
                        onChange={handleChange}
                        min="1900-01-01"
                        max="2100-12-31"
                        required
                    />

                    <label htmlFor="workout-time">Time</label>
                    <input
                        id="workout-time"
                        type="time"
                        name="time"
                        value={form.time}
                        disabled={saving}
                        onChange={handleChange}
                        required
                    />

                    <label htmlFor="workout-duration">Duration (minutes, optional)</label>
                    <input
                        id="workout-duration"
                        name="durationMin"
                        type="number"
                        min="1"
                        max="1440"
                        value={form.durationMin || ''}
                        disabled={saving}
                        onChange={handleChange}
                    />

                    {form.exercises?.length > 0 && (
                        <p className="sheet-note">
                            Exercises: {form.exercises.map((exercise) => exercise.name).join(', ')}
                        </p>
                    )}

                    {(error || storageError) && (
                        <p className="sheet-error" role="alert">
                            {error || storageError}
                        </p>
                    )}

                    <button type="submit" className="sheet-submit" disabled={saving}>
                        <CheckIcon />
                        {saving ? 'Saving...' : editing ? 'Save changes' : 'Schedule workout'}
                    </button>
                </Sheet>
            )}

            <BottomNav active="calendar" onNavigate={onNavigate} />
        </div>
    )
}

export default CalendarPage
