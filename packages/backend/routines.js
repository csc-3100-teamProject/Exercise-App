import mongoose from 'mongoose'

const RoutineExerciseSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        exerciseId: { type: String, trim: true },
        trackingFormat: {
            type: String,
            enum: [
                'weight_reps',
                'bodyweight_reps',
                'assistance_reps',
                'timed_hold',
                'time_distance',
                'time',
                'weight_distance',
            ],
        },
        sets: { type: Number, min: 0 },
        reps: { type: Number, min: 0 },
        weight: { type: Number, min: 0 },
        assistanceWeight: { type: Number, min: 0, max: 10000 },
        durationSec: { type: Number, min: 1, max: 86400 },
        durationMin: { type: Number, min: 0.1, max: 1440 },
        distanceKm: { type: Number, min: 0.01, max: 1000 },
        distanceMeters: { type: Number, min: 0.1, max: 100000 },
    },
    { _id: false }
)

const RoutineSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 80,
        },
        category: {
            type: String,
            enum: ['Strength', 'Cardio', 'Mobility'],
            required: true,
        },
        durationMin: { type: Number, min: 1, max: 1440 },
        notes: { type: String, maxlength: 300, default: '' },
        exercises: {
            type: [RoutineExerciseSchema],
            validate: {
                validator: (exercises) => exercises.length > 0,
                message: 'A routine must have at least one exercise.',
            },
        },
    },
    { timestamps: true }
)

const Routine = mongoose.model('Routine', RoutineSchema)

export default Routine
