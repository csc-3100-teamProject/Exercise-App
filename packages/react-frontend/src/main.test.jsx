import { afterEach, expect, jest, test } from '@jest/globals'
import { createRoot } from 'react-dom/client'
import MyApp from './MyApp'

jest.mock('./MyApp', () => ({ __esModule: true, default: () => null }))
jest.mock('react-dom/client', () => ({ createRoot: jest.fn() }))

afterEach(() => {
    document.body.innerHTML = ''
})

test('Testing the entry file mounts MyApp into the root element', () => {
    document.body.innerHTML = '<div id="root"></div>'
    const renderApp = jest.fn()
    createRoot.mockReturnValue({ render: renderApp })

    // Load the entry file after the root element exists.
    jest.requireActual('./main')

    expect(createRoot).toHaveBeenCalledWith(document.getElementById('root'))
    expect(renderApp).toHaveBeenCalledTimes(1)
    expect(renderApp.mock.calls[0][0].type).toBe(MyApp)
})
