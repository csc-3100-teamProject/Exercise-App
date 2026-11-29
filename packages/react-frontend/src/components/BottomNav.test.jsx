import { afterEach, expect, test } from '@jest/globals'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import BottomNav from './BottomNav'

afterEach(cleanup)

test('Testing the navigation marks the current page', () => {
    render(<BottomNav active="routines" />)
    expect(screen.getByRole('button', { name: 'Routines' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('button', { name: 'Calendar' }).getAttribute('aria-current')).toBeNull()
})

test('Testing a navigation button passes the correct page name', () => {
    let page = ''
    render(<BottomNav active="routines" onNavigate={(value) => { page = value }} />)

    fireEvent.click(screen.getByRole('button', { name: 'Profile' }))

    expect(page).toBe('profile')
})
