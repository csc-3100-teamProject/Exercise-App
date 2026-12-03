import mongoose from 'mongoose'

const SetLogSchema = new mongoose.Schema(
    {
        reps: { type: Number, min: 1, max: 1000 },
        weight: { type: Number, min: 0, max: 10000 },
        assistanceWeight: { type: Number, min: 0, max: 10000 },
        durationSec: { type: Number, min: 1, max: 86400 },
        durationMin: { type: Number, min: 0.1, max: 1440 },
        distanceKm: { type: Number, min: 0.01, max: 1000 },
        distanceMeters: { type: Number, min: 0.1, max: 100000 },
    },
    { _id: false }
)

const ExerciseSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        exerciseId: { type: String, trim: true },
        trackingFormat: {
            type: String,
            enum: [
                'weight_reps', 'bodyweight_reps', 'assistance_reps',
                'timed_hold', 'time_distance', 'time', 'weight_distance',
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
        setLogs: { type: [SetLogSchema], default: undefined },
    },
    { _id: false }
)

const WorkoutSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        name: { type: String, required: true, trim: true },
        category: { type: String, required: true, trim: true },
        // Calendar and time stored as strings so weeks dont shift with time zones 
        date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
        time: { type: String, match: /^\d{2}:\d{2}$/ },
        durationMin: { type: Number, min: 1, max: 1600 },
        exercises: { type: [ExerciseSchema], default: [] },
        completed: { type: Boolean, default: false },
        completedAt: { type: Date },
        notes: { type: String, trim: true, maxlength: 280 },
        effort: { type: String, enum: ['Easy', 'Moderate', 'Hard'] },
        distanceMi: { type: Number, min: 0 },
    },
    { collection: 'workouts_list' }
)

const Workout = mongoose.model('Workout', WorkoutSchema)

export default Workout
