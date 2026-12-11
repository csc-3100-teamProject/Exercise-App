import { afterEach, expect, jest, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import QuickLogSheet from './QuickLogSheet'

afterEach(cleanup)

function input(label, value) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
}
function click(name) {
    fireEvent.click(screen.getByRole('button', { name }))
}

test('Testing quick log shows the field to fix and does not submit invalid rows', () => {
    const save = jest.fn()
    render(<QuickLogSheet onSave={save} onClose={() => {}} />)
    for (const [field, invalid, message, valid] of [
        ['Workout name', ' ', /enter a workout name/i, 'Morning'],
        ['Duration', '0', /duration from 1 to 1440/i, '25'],
        ['Exercise 1 name', '', /name for exercise 1/i, 'Push-up'],
        ['Exercise 1 sets', '51', /sets for Push-up/i, '2'],
        ['Exercise 1 reps', '1.5', /reps for Push-up/i, '8'],
        ['Exercise 1 weight', '-1', /weight for Push-up/i, '10'],
    ]) {
        input(field, invalid)
        click('Save workout')
        expect(screen.getByRole('alert').textContent).toMatch(message)
        input(field, valid)
    }
    expect(save).not.toHaveBeenCalled()
})

test('Testing a failed quick log can be retried without losing the exercise rows', async () => {
    const save = jest.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce(undefined)
    const close = jest.fn()
    render(<QuickLogSheet onSave={save} onClose={close} />)
    click('Remove exercise 1')
    click('+ Add exercise')
    input('Exercise 1 name', 'Push-up')
    input('Exercise 1 sets', '2')
    input('Exercise 1 reps', '8')
    input('Notes', '  Before class  ')
    click('Save workout')
    expect((await screen.findByRole('alert')).textContent).toMatch(/try again/i)
    expect(close).not.toHaveBeenCalled()
    click('Save workout')
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1))
    expect(save.mock.calls[1][0]).toMatchObject({
        notes: 'Before class', completed: true,
        exercises: [{ name: 'Push-up', trackingFormat: 'bodyweight_reps',
            setLogs: [{ reps: 8, weight: 0 }, { reps: 8, weight: 0 }] }],
    })
})

test('Testing Escape closes a draft without saving it', () => {
    const save = jest.fn()
    const close = jest.fn()
    render(<QuickLogSheet onSave={save} onClose={close} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(close).toHaveBeenCalledTimes(1)
    expect(save).not.toHaveBeenCalled()
})
