import { useEffect, useState } from 'react'
import './RoutinesPage.css'
import BottomNav from '../components/BottomNav'
import Sheet, { CheckIcon, CloseIcon } from '../components/Sheet'
import { EXERCISES, exerciseTargets, findExercise, trackingFields } from './exerciseLibrary'

import { API_URL } from '../apiConfig'

const TEMPLATES = [
    {
        id: 'upper',
        name: 'Upper Body',
        category: 'Strength',
        durationMin: 45,
        exercises: [
            { name: 'Barbell bench press', sets: 3, reps: 8 },
            { name: 'Seated cable row', sets: 3, reps: 10 },
            { name: 'Seated dumbbell shoulder press', sets: 3, reps: 10 },
        ],
    },
    {
        id: 'cardio',
        name: 'Cardio Session',
        category: 'Cardio',
        durationMin: 20,
        exercises: [{ name: 'Outdoor running' }],
    },
    {
        id: 'mobility',
        name: 'Mobility Session',
        category: 'Mobility',
        durationMin: 15,
        exercises: [{ name: 'Hip Mobility' }, { name: 'Shoulder Mobility' }],
    },
]

const CATEGORIES = ['Strength', 'Cardio', 'Mobility']

async function routineRequest(url, token, options = {}) {
    const response = await fetch(`${API_URL}${url}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${token}`,
            ...(options.body ? { 'Content-Type': 'application/json' } : {}),
            ...options.headers,
        },
    })

    if (!response.ok) {
        const message = await response.text()
        throw new Error(message || 'Routine request failed')
    }

    if (response.status === 204) return null

    return response.json()
}

function formatRoutine(routine) {
    return {
        ...routine,
        id: String(routine._id),
    }
}

function editExercise(exercise) {
    const match = findExercise(exercise.name)
    return {
        ...exercise,
        exerciseId: match?.id,
        trackingFormat: match?.trackingFormat || exercise.trackingFormat || 'weight_reps',
    }
}

function saveExercise(exercise) {
    const result = {
        name: findExercise(exercise.name)?.name || exercise.name.trim(),
        exerciseId: exercise.exerciseId,
        trackingFormat: exercise.trackingFormat,
    }
    for (const { key } of trackingFields(exercise)) {
        if (exercise[key] !== '' && exercise[key] != null) {
            result[key] = Number(exercise[key])
        }
    }
    return result
}

function optionalNumber(value) {
    return value === '' || value == null ? undefined : Number(value)
}

function routineError(routine) {
    if (
        typeof routine.name !== 'string' ||
        !routine.name.trim() ||
        routine.name.length > 80
    ) {
        return 'Enter a routine name of up to 80 characters.'
    }
    if (!CATEGORIES.includes(routine.category)) return 'Choose a category.'
    if (
        routine.notes !== undefined &&
        (typeof routine.notes !== 'string' || routine.notes.length > 300)
    ) {
        return 'Keep notes within 300 characters.'
    }
    if (
        routine.durationMin !== undefined &&
        (!Number.isInteger(routine.durationMin) ||
            routine.durationMin < 1 ||
            routine.durationMin > 1440)
    ) {
        return 'Enter a duration from 1 to 1440 minutes, or leave it blank.'
    }
    if (!Array.isArray(routine.exercises) || routine.exercises.length === 0) {
        return 'Add at least one exercise.'
    }
    for (const exercise of routine.exercises) {
        if (
            typeof exercise?.name !== 'string' ||
            !exercise.name.trim() ||
            exercise.name.length > 80
        ) {
            return 'Enter a name for each exercise.'
        }
        for (const { key, label, min, max, step } of trackingFields(exercise)) {
            const value = exercise[key]
            if (value == null) continue
            if (!Number.isFinite(value) || value < min || value > max ||
                (step === 1 && !Number.isInteger(value))) {
                return `${label} must be between ${min} and ${max}${step === 1 ? ' using a whole number' : ''}.`
            }
        }
    }
    return ''
}

function ClockIcon() {
    return (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </svg>
    )
}

function PencilIcon() {
    return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20h4L19 9l-4-4L4 16z" />
            <path d="M13.5 6.5l4 4" />
        </svg>
    )
}

function PlusIcon({ size = 26 }) {
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
        </svg>
    )
}

function ChevronIcon() {
    return (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
        </svg>
    )
}

function plural(count, word) {
    return `${count} ${word}${count === 1 ? '' : 's'}`
}

// "4 × 8" and "155 lb" for the exercise rows; other formats fall back to their targets.
function exerciseSummary(exercise) {
    const format = exercise.trackingFormat || findExercise(exercise.name)?.trackingFormat || 'weight_reps'
    if (['weight_reps', 'bodyweight_reps', 'assistance_reps'].includes(format) || (exercise.sets && exercise.reps)) {
        const target = exercise.sets && exercise.reps ? `${exercise.sets} × ${exercise.reps}` : ''
        let load = ''
        if (format === 'assistance_reps' && exercise.assistanceWeight) load = `${exercise.assistanceWeight} lb assist`
        else if (exercise.weight) load = `${exercise.weight} lb`
        else if (format !== 'weight_reps') load = 'Bodyweight'
        return { target, load }
    }
    if (exercise.sets && exercise.durationSec) {
        return { target: `${exercise.sets} × ${exercise.durationSec} sec`, load: 'Bodyweight' }
    }
    return { target: exerciseTargets(exercise), load: '' }
}

function RoutineArt({ category, banner = false }) {
    return (
        <div className={`routine-art routine-art-${category.toLowerCase()}${banner ? ' routine-art-banner' : ''}`}>
            <span className={`routine-tag routine-tag-${category.toLowerCase()}`}>{category}</span>
        </div>
    )
}

function RoutineCard({ routine, onView, onEdit, editLabel, onSchedule }) {
    return (
        <article className="routine-card" aria-label={routine.name}>
            <RoutineArt category={routine.category} />
            <div className="routine-body">
                <div className="routine-title">
                    <h3>{routine.name}</h3>
                    <button type="button" className="routine-icon-button" aria-label={editLabel}
                        onClick={onEdit}>
                        <PencilIcon />
                    </button>
                </div>
                <p className="routine-meta">
                    <ClockIcon />
                    {routine.durationMin ? `${routine.durationMin} min` : 'Any length'}
                    <i aria-hidden="true" />
                    {plural(routine.exercises.length, 'exercise')}
                </p>
                <button type="button" className="routine-secondary" onClick={onView}>
                    View
                </button>
                <button type="button" className="routine-primary" disabled={!onSchedule}
                    onClick={onSchedule}>
                    Schedule
                </button>
            </div>
        </article>
    )
}

// Name, type and exercise targets. Used by the Create sheet and the Edit page.
function RoutineFields({ form, onChange, onExercise, onAddExercise, onRemoveExercise, full }) {
    return (
        <>
            <label htmlFor="routine-name">Routine name</label>
            <input id="routine-name" name="name" value={form.name}
                onChange={onChange} maxLength={80} autoFocus required />

            <label htmlFor="routine-category">Training type</label>
            <select id="routine-category" name="category" value={form.category} onChange={onChange}>
                {CATEGORIES.map((category) => (
                    <option key={category}>{category}</option>
                ))}
            </select>

            {full && (
                <>
                    <label htmlFor="routine-duration">Duration (minutes, optional)</label>
                    <input id="routine-duration" name="durationMin" type="number"
                        min="1" max="1440" value={form.durationMin} onChange={onChange} />

                    <label htmlFor="routine-notes">Notes (optional)</label>
                    <textarea id="routine-notes" name="notes" rows="2"
                        maxLength={300} value={form.notes} onChange={onChange} />
                </>
            )}

            <div className="sheet-section-header">
                <h3>Exercises</h3>
                {full ? (
                    <button type="button" className="routine-chip-button" onClick={onAddExercise}>
                        Add exercise
                    </button>
                ) : (
                    <span>{form.exercises.length} added</span>
                )}
            </div>

            <datalist id="routine-exercise-list">
                {EXERCISES.map((exercise) => (
                    <option key={exercise.id} value={exercise.name} />
                ))}
            </datalist>

            {form.exercises.map((exercise, index) => (
                <fieldset className="sheet-exercise" key={index}>
                    <legend className="visually-hidden">Exercise {index + 1}</legend>
                    <div className="sheet-exercise-top">
                        <span className="sheet-exercise-number">{String(index + 1).padStart(full ? 2 : 1, '0')}</span>
                        <input className="sheet-exercise-name" name="name" value={exercise.name}
                            maxLength={80} list="routine-exercise-list" placeholder="Exercise name"
                            aria-label="Exercise name"
                            onChange={(event) => onExercise(index, event)} required />
                        {form.exercises.length > 1 && (
                            <button type="button" className="sheet-remove"
                                aria-label={`Remove exercise ${index + 1}`}
                                onClick={() => onRemoveExercise(index)}>
                                {full ? <span className="routine-remove">Remove</span> : <CloseIcon size={18} />}
                            </button>
                        )}
                    </div>
                    <div className="sheet-fields">
                        {trackingFields(exercise).map(({ key, label, min, max, step }) => (
                            <label key={key}>
                                {label.replace(' (lb)', '')}
                                <input name={key} type="number" min={min} max={max} step={step}
                                    placeholder={key === 'weight' && exercise.trackingFormat === 'bodyweight_reps' ? 'Bodyweight' : ''}
                                    value={exercise[key] ?? ''}
                                    onChange={(event) => onExercise(index, event)} />
                            </label>
                        ))}
                    </div>
                </fieldset>
            ))}

            {!full && (
                <button type="button" className="sheet-add" onClick={onAddExercise}>
                    + Add exercise
                </button>
            )}
        </>
    )
}

function RoutinesPage({ user, token, onNavigate, onUseRoutine, onStartRoutine, inProgress }) {
    const [data, setData] = useState({ items: [], error: '' })
    const [loading, setLoading] = useState(Boolean(user?.id && token))

    useEffect(() => {
        if (!user?.id || !token) return undefined
        let active = true

        routineRequest(`/users/${user.id}/routines`, token)
            .then((routines) => {
                if (active) setData({ items: routines.map(formatRoutine), error: '' })
            })
            .catch((error) => {
                if (active) setData({ items: [], error: error.message || 'Could not load routines.' })
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [user?.id, token])

    const [filter, setFilter] = useState('All')
    const [viewing, setViewing] = useState('')
    const [form, setForm] = useState(null)
    const [deletingId, setDeletingId] = useState('')
    const [search, setSearch] = useState('')
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

    const loadError = !user?.id || !token ? 'Please log in to view routines.' : data.error
    const query = search.trim().toLowerCase()
    const inFilter = (routine) => filter === 'All' || routine.category === filter
    const visibleRoutines = data.items.filter((routine) =>
        inFilter(routine) &&
        (routine.name.toLowerCase().includes(query) ||
            routine.exercises.some((exercise) => exercise.name.toLowerCase().includes(query)))
    )
    const visibleTemplates = TEMPLATES.filter(inFilter)
    const viewed = data.items.find((routine) => routine.id === viewing) ||
        TEMPLATES.find((routine) => routine.id === viewing)
    const viewedIsTemplate = TEMPLATES.some((routine) => routine.id === viewing)

    function openForm(routine, id = '') {
        setForm({
            id,
            name: routine?.name || '',
            category: routine?.category || (filter === 'All' ? 'Strength' : filter),
            durationMin: routine?.durationMin ?? '',
            notes: routine?.notes || '',
            exercises: routine
                ? routine.exercises.map(editExercise)
                : [editExercise({ name: '' })],
        })
        setDeletingId('')
        setError('')
        setMessage('')
        if (id) window.scrollTo(0, 0)
    }

    function closeForm() {
        setForm(null)
        setError('')
    }

    function changeForm(event) {
        const { name, value } = event.target
        setForm({ ...form, [name]: value })
        setError('')
    }

    function changeExercise(index, event) {
        const { name, value } = event.target
        const exercises = form.exercises.map((exercise, i) => {
            if (i !== index) return exercise
            if (name !== 'name') return { ...exercise, [name]: value }

            const updated = editExercise({ name: value })
            for (const { key } of trackingFields(updated)) {
                updated[key] = exercise[key] ?? ''
            }
            return updated
        })
        setForm({ ...form, exercises })
        setError('')
    }

    function addExercise() {
        setForm({ ...form, exercises: [...form.exercises, editExercise({ name: '' })] })
    }

    function removeExercise(index) {
        setForm({ ...form, exercises: form.exercises.filter((_, i) => i !== index) })
        setError('')
    }

    async function saveRoutine(event) {
        event.preventDefault()

        const routine = {
            name: form.name.trim(),
            category: form.category,
            durationMin: optionalNumber(form.durationMin),
            notes: form.notes.trim(),
            exercises: form.exercises.map(saveExercise),
        }

        const problem = routineError(routine)
        if (problem) {
            setError(problem)
            return
        }

        const editing = Boolean(form.id)
        const url = editing
            ? `/users/${user.id}/routines/${form.id}`
            : `/users/${user.id}/routines`

        try {
            const saved = formatRoutine(
                await routineRequest(url, token, {
                    method: editing ? 'PUT' : 'POST',
                    body: JSON.stringify(routine),
                })
            )

            setData((current) => ({
                ...current,
                items: editing
                    ? current.items.map((item) => (item.id === saved.id ? saved : item))
                    : [saved, ...current.items],
            }))

            setForm(null)
            setSearch('')
            setError('')
            setViewing(editing ? saved.id : '')
            window.scrollTo(0, 0)
            setMessage(editing ? 'Routine updated.' : 'Routine saved.')
        } catch (error) {
            setError(error.message || 'Could not save routine.')
        }
    }

    async function deleteRoutine(id) {
        setMessage('')

        try {
            await routineRequest(`/users/${user.id}/routines/${id}`, token, {
                method: 'DELETE',
            })

            setData((current) => ({
                ...current,
                items: current.items.filter((routine) => routine.id !== id),
            }))

            setDeletingId('')
            setViewing('')
            setError('')
            setMessage('Routine deleted.')
        } catch (error) {
            setError(error.message || 'Could not delete routine.')
        }
    }

    function view(id) {
        setViewing(id)
        setDeletingId('')
        setMessage('')
        window.scrollTo(0, 0)
    }

    function editRoutine(routine, isTemplate) {
        if (isTemplate) openForm(routine)
        else openForm(routine, routine.id)
    }

    const alerts = (
        <>
            {(loadError || (error && !form)) && (
                <p className="routines-error" role="alert">{loadError || error}</p>
            )}
            {message && (
                <p className="routines-success" role="status">{message}</p>
            )}
        </>
    )

    let content
    if (form?.id) {
        content = (
            <form className="routines-edit" onSubmit={saveRoutine} noValidate>
                <button type="button" className="routines-back" onClick={closeForm}>
                    ‹ Cancel
                </button>
                <h1>Edit routine</h1>
                <p className="routines-subtitle">Update the routine details and exercise targets.</p>
                <div className="sheet sheet-inline">
                    <RoutineFields form={form} full onChange={changeForm} onExercise={changeExercise}
                        onAddExercise={addExercise} onRemoveExercise={removeExercise} />
                    {error && <p className="sheet-error" role="alert">{error}</p>}
                    <div className="routines-edit-actions">
                        <button type="button" className="routine-secondary" onClick={closeForm}>
                            Cancel
                        </button>
                        <button type="submit" className="routine-primary">Save changes</button>
                    </div>
                </div>
            </form>
        )
    } else if (viewed) {
        content = (
            <section className="routine-detail" aria-labelledby="routine-detail-heading">
                <div className="routines-detail-top">
                    <button type="button" className="routines-back" onClick={() => view('')}>
                        ‹ All routines
                    </button>
                    <button type="button" className="routine-square-button"
                        aria-label={viewedIsTemplate ? `Use ${viewed.name} as a template` : `Edit ${viewed.name}`}
                        disabled={Boolean(loadError)}
                        onClick={() => editRoutine(viewed, viewedIsTemplate)}>
                        <PencilIcon />
                    </button>
                </div>
                <h1 id="routine-detail-heading">{viewed.name}</h1>
                <p className="routines-subtitle">
                    {viewed.category}
                    {viewed.durationMin ? ` · ${viewed.durationMin} min` : ''}
                    {` · ${plural(viewed.exercises.length, 'exercise')}`}
                    {viewedIsTemplate ? ' · Starter template' : ''}
                </p>
                {alerts}
                <div className="routine-detail-card">
                    <RoutineArt category={viewed.category} banner />
                    {viewed.notes && <p className="routine-notes">{viewed.notes}</p>}
                    <ol className="routine-exercises">
                        {viewed.exercises.map((exercise, index) => {
                            const { target, load } = exerciseSummary(exercise)
                            return (
                                <li key={index}>
                                    <span className="routine-index">{String(index + 1).padStart(2, '0')}</span>
                                    <strong>{exercise.name}</strong>
                                    <span className="routine-target">{target}</span>
                                    <span className="routine-load">{load}</span>
                                    <ChevronIcon />
                                </li>
                            )
                        })}
                    </ol>
                    <div className="routine-detail-actions">
                        <button type="button" className="routine-secondary" disabled={!onUseRoutine}
                            onClick={() => onUseRoutine(viewed)}>
                            Schedule
                        </button>
                        {onStartRoutine && (
                            <button type="button" className="routine-primary"
                                onClick={() => onStartRoutine(inProgress ? undefined : viewed)}>
                                {inProgress ? 'Resume workout' : 'Start routine'}
                            </button>
                        )}
                    </div>
                </div>
                {!viewedIsTemplate && (
                    <div className="routine-more">
                        <button type="button" className="routines-link"
                            onClick={() => openForm({ ...viewed, name: viewed.name.slice(0, 75) + ' copy' })}>
                            Duplicate
                        </button>
                        {deletingId === viewed.id ? (
                            <>
                                <button type="button" className="routines-link routines-danger"
                                    onClick={() => deleteRoutine(viewed.id)}>
                                    Delete routine
                                </button>
                                <button type="button" className="routines-link"
                                    onClick={() => setDeletingId('')}>
                                    Keep routine
                                </button>
                            </>
                        ) : (
                            <button type="button" className="routines-link routines-danger"
                                onClick={() => setDeletingId(viewed.id)}>
                                Delete
                            </button>
                        )}
                    </div>
                )}
            </section>
        )
    } else {
        content = (
            <>
                <header className="routines-header">
                    <h1>Routines</h1>
                    <button type="button" className="routines-add" aria-label="New routine"
                        disabled={Boolean(loadError)} onClick={() => openForm()}>
                        <PlusIcon />
                    </button>
                </header>

                <div className="routine-filters" role="group" aria-label="Filter by training type">
                    {['All', ...CATEGORIES].map((category) => (
                        <button key={category} type="button" aria-pressed={filter === category}
                            className={filter === category ? 'routine-filter-active' : ''}
                            onClick={() => setFilter(category)}>
                            {category === 'All' ? 'All routines' : category}
                        </button>
                    ))}
                </div>

                {inProgress && onStartRoutine && (
                    <button type="button" className="routines-resume" onClick={() => onStartRoutine()}>
                        Workout in progress · Resume
                    </button>
                )}

                {alerts}

                {data.items.length > 3 && (
                    <input className="routine-search" type="search" value={search}
                        aria-label="Search routines" placeholder="Search routines"
                        onChange={(event) => setSearch(event.target.value)} />
                )}

                {loading && <p className="routines-note">Loading routines...</p>}

                <section className="routines-list" aria-label="Your routines">
                    {visibleRoutines.map((routine) => (
                        <RoutineCard key={routine.id} routine={routine}
                            editLabel={`Edit ${routine.name}`}
                            onEdit={() => openForm(routine, routine.id)}
                            onView={() => view(routine.id)}
                            onSchedule={onUseRoutine && (() => onUseRoutine(routine))} />
                    ))}
                    {!loading && query && visibleRoutines.length === 0 && (
                        <p className="routines-note">No routines match your search.</p>
                    )}
                    {!loading && !query && visibleRoutines.length === 0 && (
                        <button type="button" className="routine-create" disabled={Boolean(loadError)}
                            onClick={() => openForm()}>
                            <span className="routine-create-icon"><PlusIcon size={22} /></span>
                            <strong>Create a routine</strong>
                            <span>Build a reusable workout from scratch</span>
                        </button>
                    )}
                </section>

                {visibleTemplates.length > 0 && (
                    <section className="routines-list" aria-labelledby="templates-heading">
                        <h2 id="templates-heading">Starter templates</h2>
                        {visibleTemplates.map((routine) => (
                            <RoutineCard key={routine.id} routine={routine}
                                editLabel={`Use ${routine.name} as a template`}
                                onEdit={() => openForm(routine)}
                                onView={() => view(routine.id)}
                                onSchedule={onUseRoutine && (() => onUseRoutine(routine))} />
                        ))}
                    </section>
                )}
            </>
        )
    }

    return (
        <main className="routines-page">
            <div className="routines-content">{content}</div>

            {form && !form.id && (
                <Sheet title="Create routine" onClose={closeForm} onSubmit={saveRoutine}>
                    <RoutineFields form={form} onChange={changeForm} onExercise={changeExercise}
                        onAddExercise={addExercise} onRemoveExercise={removeExercise} />
                    {error && <p className="sheet-error" role="alert">{error}</p>}
                    <button type="submit" className="sheet-submit">
                        <CheckIcon />
                        Create routine
                    </button>
                </Sheet>
            )}

            <BottomNav active="routines" onNavigate={onNavigate} />
        </main>
    )
}

export default RoutinesPage
