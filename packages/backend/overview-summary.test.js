import { expect, test } from '@jest/globals'
import { buildOverview } from './overview.js'

const today = '2026-11-18' // Wednesday
const user = { _id: 'member-1', username: 'Jordan', weeklyGoal: 2 }

function workout(name, date, completed, time) {
    return {
        _id: name, name, date, completed, time, category: 'Strength', durationMin: 30,
        exercises: [{ name: 'Squat', sets: 2, reps: 5, weight: 10 }],
    }
}

test('Testing the week starts Monday and separates plans from completed workouts', () => {
    const workouts = [
        workout('Evening', today, false, '18:00'),
        workout('Yesterday', '2026-11-17', true),
        workout('Morning', today, false, '07:00'),
        workout('Tomorrow', '2026-11-19', false),
        workout('Last week', '2026-11-11', true),
    ]
    const home = buildOverview({ user, workouts, today })
    expect(home.week[0]).toMatchObject({ date: '2026-11-16', label: 'Mon', status: null })
    expect(home.week[1].status).toBe('done')
    expect(home.week[2]).toMatchObject({ isToday: true, status: 'planned' })
    expect(home.todaysPlan.map((item) => item.name)).toEqual(['Morning', 'Evening'])
    expect(home.recentActivity.map((item) => item.name)).toEqual(['Yesterday', 'Last week'])
    expect(home.weeklyGoal).toMatchObject({ completed: 1, remaining: 1, status: 'On track' })
    expect(home.trainingVolume.total).toBe(100)
    expect(home.trainingVolume.changePct).toBe(0)
    expect(home.trainingVolume.daily[1]).toMatchObject({ label: 'Tue', volume: 100 })
})

test('Testing a finished week counts while the next week is in progress', () => {
    const workouts = [
        workout('Last Monday', '2026-11-09', true),
        workout('Last Tuesday', '2026-11-10', true),
        workout('This Monday', '2026-11-16', true),
    ]
    const before = buildOverview({ user, workouts, today })
    expect(before.streak.weeks).toBe(1)
    expect(before.trainingVolume.changePct).toBe(-50)

    workouts.push(workout('Today', today, true))
    const after = buildOverview({ user, workouts, today })
    expect(after.weeklyGoal.status).toBe('Goal met')
    expect(after.streak).toMatchObject({ weeks: 2, longestWeeks: 2 })
})

test('Testing a missed week breaks the current streak but keeps the longest streak', () => {
    const workouts = [workout('Earlier workout', '2026-11-02', true)]
    const home = buildOverview({ user: { ...user, weeklyGoal: 1 }, workouts, today })
    expect(home.streak).toMatchObject({ weeks: 0, longestWeeks: 1 })
})

test('Testing Sunday with no workouts and no previous volume', () => {
    const home = buildOverview({ user: { username: 'New member' }, workouts: [], today: '2026-11-22' })
    expect(home.weeklyGoal).toMatchObject({ goal: 5, status: 'Behind', daysRemaining: 0 })
    expect(home.trainingVolume).toMatchObject({ total: 0, changePct: null })
    expect(home.streak).toMatchObject({ weeks: 0, longestWeeks: 0 })
})

test('Testing a completed workout on Home uses each logged weight, not the planned target', () => {
    const lift = workout('Bench', today, true)
    lift.exercises = [{
        name: 'Bench', sets: 2, reps: 10, weight: 100,
        setLogs: [{ reps: 8, weight: 95 }, { reps: 6, weight: 105 }],
    }]
    const home = buildOverview({ user, workouts: [lift], today })
    expect(home.trainingVolume.total).toBe(1390)
})
