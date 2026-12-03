import { EXERCISES } from '../pages/exerciseLibrary'
import { CloseIcon } from './Sheet'

const blankExercise = () => ({ name: '', sets: '3', reps: '10', weight: '' })

// Editable exercise cards (name, sets, reps, weight) with an "Add exercise" button.
function ExerciseRows({ idPrefix, exercises, onChange, disabled = false }) {
    function update(index, key, value) {
        onChange(exercises.map((exercise, i) => (i === index ? { ...exercise, [key]: value } : exercise)))
    }

    return (
        <>
            <div className="sheet-section-header">
                <h3>Exercises</h3>
                <span>{exercises.length} added</span>
            </div>

            <datalist id={`${idPrefix}-exercise-list`}>
                {EXERCISES.map((exercise) => (
                    <option key={exercise.id} value={exercise.name} />
                ))}
            </datalist>

            {exercises.map((exercise, index) => (
                <div className="sheet-exercise" key={index}>
                    <div className="sheet-exercise-top">
                        <span className="sheet-exercise-number">{index + 1}</span>
                        <input
                            className="sheet-exercise-name"
                            aria-label={`Exercise ${index + 1} name`}
                            placeholder="Exercise name"
                            list={`${idPrefix}-exercise-list`}
                            maxLength={80}
                            value={exercise.name}
                            disabled={disabled}
                            onChange={(event) => update(index, 'name', event.target.value)}
                        />
                        <button
                            type="button"
                            className="sheet-remove"
                            aria-label={`Remove exercise ${index + 1}`}
                            disabled={disabled}
                            onClick={() => onChange(exercises.filter((_, i) => i !== index))}
                        >
                            <CloseIcon size={18} />
                        </button>
                    </div>
                    <div className="sheet-fields">
                        {[
                            ['sets', 'Sets'],
                            ['reps', 'Reps'],
                            ['weight', 'Weight'],
                        ].map(([key, label]) => (
                            <label key={key}>
                                {label}
                                <input
                                    type="number"
                                    inputMode="decimal"
                                    min={key === 'weight' ? 0 : 1}
                                    placeholder={key === 'weight' ? 'BW' : ''}
                                    aria-label={`Exercise ${index + 1} ${label.toLowerCase()}`}
                                    value={exercise[key]}
                                    disabled={disabled}
                                    onChange={(event) => update(index, key, event.target.value)}
                                />
                            </label>
                        ))}
                    </div>
                </div>
            ))}

            <button
                type="button"
                className="sheet-add"
                disabled={disabled}
                onClick={() => onChange([...exercises, blankExercise()])}
            >
                + Add exercise
            </button>
        </>
    )
}

export default ExerciseRows
