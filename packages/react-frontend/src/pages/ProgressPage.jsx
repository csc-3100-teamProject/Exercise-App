import BottomNav from '../components/BottomNav'
import { useEffect, useState } from 'react'
import { API_URL } from '../apiConfig'
import { LoggedSets } from './WorkoutPage'
import { heaviestSet, workoutVolume } from './workoutSession'
import './ProgressPage.css'

const CATEGORIES = ['Strength', 'Cardio', 'Mobility']

function localDateString(date = new Date()) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

function parseDate(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number)
    return new Date(y, m - 1, d)
}

function categoryColor(category) {
    if (category === 'Cardio') return '#6fd6c2'
    if (category === 'Mobility') return '#a78bfa'
    return '#c6f35c'
}

function shortNumber(value) {
    if (value >= 1000) return `${Number((value / 1000).toFixed(value >= 10000 ? 0 : 1))}k`
    return value.toLocaleString()
}

// "+12.4% vs last month", or null when there is nothing to compare with.
function change(current, previous) {
    if (!previous) return null
    const percent = ((current - previous) / previous) * 100
    const rounded = Math.abs(percent) >= 10 ? Math.round(percent) : Number(percent.toFixed(1))
    return { text: `${rounded >= 0 ? '+' : ''}${rounded}%`, down: rounded < 0 }
}

function mondayOf(date) {
    const day = new Date(date.getFullYear(), date.getMonth(), date.getDate())
    day.setDate(day.getDate() - ((day.getDay() + 6) % 7))
    return day
}

function StatCard({ label, value, description, trend }) {
    return (
        <div className="progress-stat">
            <p>{label}</p>
            <strong>{value}</strong>
            <span className={trend === 'down' ? 'progress-trend-down' : trend ? 'progress-trend-up' : ''}>
                {description}
            </span>
        </div>
    )
}

// Weekly strength volume for the six weeks ending with the selected month.
function VolumeChart({ workouts, endDate }) {
    const [hover, setHover] = useState(null)
    const lastMonday = mondayOf(endDate)
    const weeks = Array.from({ length: 6 }, (_, i) => {
        const start = new Date(lastMonday)
        start.setDate(start.getDate() - (5 - i) * 7)
        const end = new Date(start)
        end.setDate(end.getDate() + 6)
        const from = localDateString(start)
        const to = localDateString(end)
        const volume = workouts
            .filter((workout) => workout.category === 'Strength' && workout.date >= from && workout.date <= to)
            .reduce((sum, workout) => sum + workoutVolume(workout), 0)
        return { start, volume }
    })
    const max = Math.max(...weeks.map((week) => week.volume))
    const top = max > 0 ? Math.ceil(max / 3 / 1000) * 3000 || 3000 : 3000
    const trend = change(weeks[5].volume, weeks[4].volume)

    const width = 320
    const height = 170
    const left = 34
    const bottom = 150
    const x = (i) => left + (i * (width - left - 6)) / 5
    const y = (value) => bottom - (value / top) * (bottom - 10)
    const points = weeks.map((week, i) => [x(i), y(week.volume)])
    let line = `M${points[0][0]},${points[0][1]}`
    for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1]
        const [x1, y1] = points[i]
        const mid = (x0 + x1) / 2
        line += ` C${mid},${y0} ${mid},${y1} ${x1},${y1}`
    }
    const area = `${line} L${points[5][0]},${bottom} L${points[0][0]},${bottom} Z`
    const label = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    return (
        <section className="panel" aria-labelledby="volume-heading">
            <div className="progress-panel-top">
                <div>
                    <h2 id="volume-heading">Training volume</h2>
                    <p className="progress-panel-note">Weekly strength volume</p>
                </div>
                {trend && (
                    <span className={`progress-badge${trend.down ? ' progress-badge-down' : ''}`}>
                        {trend.text}
                    </span>
                )}
            </div>
            {max === 0 ? (
                <p className="empty-text">No completed workouts in this month.</p>
            ) : (
                <div className="progress-line-wrap">
                    <svg className="progress-line" viewBox={`0 0 ${width} ${height + 20}`}
                        role="img" aria-label="Weekly strength volume for the last six weeks"
                        onMouseLeave={() => setHover(null)}>
                        <defs>
                            <linearGradient id="volume-fill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#c6f35c" stopOpacity="0.28" />
                                <stop offset="100%" stopColor="#c6f35c" stopOpacity="0" />
                            </linearGradient>
                        </defs>
                        {[0, 1, 2, 3].map((step) => (
                            <g key={step}>
                                <line x1={left} x2={width} y1={y((top / 3) * step)} y2={y((top / 3) * step)}
                                    className="progress-grid" />
                                <text x={left - 8} y={y((top / 3) * step) + 4} textAnchor="end">
                                    {shortNumber((top / 3) * step)}
                                </text>
                            </g>
                        ))}
                        <path d={area} fill="url(#volume-fill)" />
                        <path d={line} fill="none" stroke="#c6f35c" strokeWidth="2.5" strokeLinecap="round" />
                        {hover !== null && (
                            <>
                                <line x1={points[hover][0]} x2={points[hover][0]} y1={10} y2={bottom}
                                    className="progress-crosshair" />
                                <circle cx={points[hover][0]} cy={points[hover][1]} r="5"
                                    fill="#c6f35c" stroke="#12161b" strokeWidth="2" />
                            </>
                        )}
                        {[0, 2, 5].map((i) => (
                            <text key={i} x={x(i)} y={height + 6}
                                textAnchor={i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}>
                                {label(weeks[i].start)}
                            </text>
                        ))}
                        {points.map(([px], i) => (
                            <rect key={i} x={px - 26} y={0} width={52} height={bottom}
                                fill="transparent" onMouseEnter={() => setHover(i)} />
                        ))}
                    </svg>
                    {hover !== null && (
                        <div className="progress-tooltip"
                            style={{ left: `${(points[hover][0] / width) * 100}%` }}>
                            <span>Week of {label(weeks[hover].start)}</span>
                            <strong>{weeks[hover].volume.toLocaleString()} lb</strong>
                        </div>
                    )}
                    <table className="visually-hidden">
                        <caption>Weekly strength volume</caption>
                        <tbody>
                            {weeks.map((week) => (
                                <tr key={week.start.toISOString()}>
                                    <th scope="row">Week of {label(week.start)}</th>
                                    <td>{week.volume.toLocaleString()} lb</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    )
}

function WorkoutMix({ workouts }) {
    const radius = 70
    const circumference = 2 * Math.PI * radius
    const counts = CATEGORIES.map(
        (category) => workouts.filter((workout) => workout.category === category).length
    )
    const lengths = counts.map((count) => (workouts.length ? (count / workouts.length) * circumference : 0))
    const slices = CATEGORIES.map((category, i) => ({
        category,
        count: counts[i],
        length: lengths[i],
        offset: lengths.slice(0, i).reduce((sum, length) => sum + length, 0),
    }))
    const gap = counts.filter((count) => count > 0).length > 1 ? 3 : 0

    return (
        <section className="panel" aria-labelledby="mix-heading">
            <h2 id="mix-heading">Workout mix</h2>
            <p className="progress-panel-note">By session type</p>
            {workouts.length === 0 ? (
                <p className="empty-text">
                    Complete a workout in Calendar to see your workout mix.
                </p>
            ) : (
                <div className="progress-mix">
                    <div className="progress-donut">
                        <svg viewBox="0 0 180 180" aria-hidden="true">
                            <circle cx="90" cy="90" r={radius} fill="none" stroke="#1c212a" strokeWidth="22" />
                            {slices.filter((slice) => slice.count > 0).map((slice) => (
                                <circle key={slice.category} cx="90" cy="90" r={radius} fill="none"
                                    stroke={categoryColor(slice.category)} strokeWidth="22"
                                    strokeDasharray={`${Math.max(slice.length - gap, 0.1)} ${circumference}`}
                                    strokeDashoffset={-slice.offset}
                                    transform="rotate(-90 90 90)">
                                    <title>{`${slice.category}: ${slice.count}`}</title>
                                </circle>
                            ))}
                        </svg>
                        <div className="progress-donut-label">
                            <strong>{workouts.length}</strong>
                            <span>{workouts.length === 1 ? 'session' : 'sessions'}</span>
                        </div>
                    </div>
                    <ul className="progress-mix-list">
                        {slices.map((slice) => (
                            <li key={slice.category}>
                                <i style={{ background: categoryColor(slice.category) }} aria-hidden="true" />
                                <span>{slice.category}</span>
                                <strong>
                                    {slice.count} · {Math.round((slice.count / workouts.length) * 100)}%
                                </strong>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </section>
    )
}

function BestLifts({ workouts }) {
    const records = []

    for (const workout of workouts) {
        for (const exercise of workout.exercises || []) {
            if (
                !exercise ||
                typeof exercise.name !== 'string' ||
                !exercise.name.trim()
            )
                continue
            const weight = heaviestSet(exercise)
            if (!Number.isFinite(weight) || weight <= 0) continue

            const name = exercise.name.trim()
            const record = records.find(
                (item) => item.name.toLowerCase() === name.toLowerCase()
            )
            if (!record) {
                records.push({
                    name,
                    weight,
                    date: workout.date,
                })
            } else if (weight > record.weight) {
                record.weight = weight
                record.date = workout.date
            }
        }
    }

    const best = records.sort((a, b) => b.weight - a.weight).slice(0, 3)

    return (
        <section className="panel" aria-labelledby="records-heading">
            <h2 id="records-heading">Best lifts</h2>
            <p className="progress-panel-note">
                Up to three heaviest logged weights in the selected month
            </p>
            {best.length === 0 && (
                <p className="empty-text">
                    Best lifts appear when completed workouts include exercise
                    weights.
                </p>
            )}
            <ul className="progress-activity">
                {best.map((record) => (
                    <li key={record.name.toLowerCase()}>
                        <div>
                            <strong>{record.name}</strong>
                            <p>
                                {parseDate(record.date).toLocaleDateString(
                                    'en-US',
                                    { month: 'short', day: 'numeric' }
                                )}
                            </p>
                        </div>
                        <span>{record.weight.toLocaleString()} lb</span>
                    </li>
                ))}
            </ul>
        </section>
    )
}

function RecentWorkouts({ workouts, onNavigate }) {
    const [showAll, setShowAll] = useState(false)
    const sorted = [...workouts].sort((a, b) => {
        return (
            b.date.localeCompare(a.date) ||
            (b.time || '').localeCompare(a.time || '')
        )
    })
    const recent = showAll ? sorted : sorted.slice(0, 5)

    return (
        <section className="panel" aria-labelledby="completed-heading">
            <div className="progress-section-header">
                <h2 id="completed-heading">Completed workouts</h2>
                {sorted.length > 5 && (
                    <button
                        type="button"
                        className="progress-link"
                        aria-expanded={showAll}
                        aria-controls="progress-workout-list"
                        onClick={() => setShowAll(!showAll)}
                    >
                        {showAll ? 'Show less' : `View all (${sorted.length})`}
                    </button>
                )}
            </div>
            {recent.length === 0 && (
                <p className="empty-text">
                    Your completed workouts will appear here.
                </p>
            )}
            {recent.length === 0 && (
                <button
                    type="button"
                    className="progress-link"
                    onClick={() => onNavigate?.('calendar')}
                >
                    Open Calendar →
                </button>
            )}
            <ul className="progress-activity" id="progress-workout-list">
                {recent.map((workout) => (
                    <li key={workout.id || workout._id}>
                        <div>
                            <strong>{workout.name}</strong>
                            <p>
                                {parseDate(workout.date).toLocaleDateString(
                                    'en-US',
                                    { month: 'short', day: 'numeric' }
                                )}{' '}
                                · {workout.category}
                            </p>
                            <LoggedSets exercises={workout.exercises} />
                        </div>
                        {Number.isFinite(workout.durationMin) &&
                            workout.durationMin > 0 && (
                                <span>{workout.durationMin} min</span>
                            )}
                    </li>
                ))}
            </ul>
        </section>
    )
}

function ProgressPage({ user, workouts = [], onNavigate, storageError }) {
    const [currentDate, setCurrentDate] = useState(new Date())
    const [streak, setStreak] = useState(null)
    const today = localDateString()
    const month = localDateString(currentDate).slice(0, 7)
    const previousMonth = localDateString(
        new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1)
    ).slice(0, 7)
    const isCurrentMonth = month === today.slice(0, 7)
    const monthName = currentDate.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
    })
    const done = workouts.filter((workout) => workout.completed && workout.date <= today)
    const inMonth = (key) => done.filter((workout) => workout.date.slice(0, 7) === key)
    const completed = inMonth(month)
    const before = inMonth(previousMonth)
    const minutesOf = (list) =>
        list
            .filter((workout) => Number.isFinite(workout.durationMin) && workout.durationMin > 0)
            .reduce((sum, workout) => sum + workout.durationMin, 0)
    const volumeOf = (list) => list.reduce((sum, workout) => sum + workoutVolume(workout), 0)
    const minutes = minutesOf(completed)
    const volume = volumeOf(completed)
    const countChange = completed.length - before.length
    const timeChange = change(minutes, minutesOf(before))
    const volumeChange = change(volume, volumeOf(before))
    const monthEnd = isCurrentMonth
        ? parseDate(today)
        : new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)

    useEffect(() => {
        if (!user?.id) return undefined
        const controller = new AbortController()
        fetch(`${API_URL}/users/${user.id}/overview?date=${localDateString()}`, {
            signal: controller.signal,
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((overview) => {
                if (overview?.streak) setStreak(overview.streak)
            })
            .catch(() => {})
        return () => controller.abort()
    }, [user?.id, workouts])

    function changeMonth(amount) {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + amount, 1))
    }

    return (
        <main className="progress-page">
            <div className="progress-content">
                <header className="progress-header">
                    <h1>Progress</h1>
                    <div className="progress-month-controls">
                        <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}>
                            ‹
                        </button>
                        <span className="progress-month" aria-live="polite">
                            {monthName}
                        </span>
                        <button type="button" aria-label="Next month" disabled={isCurrentMonth}
                            onClick={() => changeMonth(1)}>
                            ›
                        </button>
                    </div>
                </header>
                {!isCurrentMonth && (
                    <button type="button" className="progress-link progress-this-month"
                        onClick={() => setCurrentDate(new Date())}>
                        This month
                    </button>
                )}
                {storageError && (
                    <p className="form-error" role="alert">
                        {storageError}
                    </p>
                )}

                <section className="progress-stats" aria-label="Monthly training summary">
                    <StatCard
                        label="Workouts"
                        value={completed.length}
                        description={
                            before.length || completed.length
                                ? `${countChange >= 0 ? '+' : ''}${countChange} vs last month`
                                : 'Completed sessions'
                        }
                        trend={before.length || completed.length ? (countChange < 0 ? 'down' : 'up') : ''}
                    />
                    <StatCard
                        label="Training time"
                        value={minutes ? `${Number((minutes / 60).toFixed(1))}h` : '—'}
                        description={
                            timeChange
                                ? `${timeChange.text} vs last month`
                                : minutes
                                    ? `${minutes} recorded minutes`
                                    : 'No duration recorded'
                        }
                        trend={timeChange && (timeChange.down ? 'down' : 'up')}
                    />
                    <StatCard
                        label="Total volume"
                        value={volume > 0 ? shortNumber(volume) : '—'}
                        description={
                            volumeChange
                                ? `${volumeChange.text} vs last month`
                                : volume > 0
                                    ? `${volume.toLocaleString()} lb lifted`
                                    : 'Reps × weight for each set'
                        }
                        trend={volumeChange && (volumeChange.down ? 'down' : 'up')}
                    />
                    <StatCard
                        label="Current streak"
                        value={streak ? `${streak.weeks} wk${streak.weeks === 1 ? '' : 's'}` : '—'}
                        description={streak ? `Personal best: ${streak.longestWeeks}` : 'Weeks meeting your goal'}
                    />
                </section>

                <VolumeChart workouts={done} endDate={monthEnd} />
                <WorkoutMix workouts={completed} />
                <BestLifts workouts={completed} />
                <RecentWorkouts
                    key={month}
                    workouts={completed}
                    onNavigate={onNavigate}
                />
            </div>

            <BottomNav active="progress" onNavigate={onNavigate} />
        </main>
    )
}

export default ProgressPage
