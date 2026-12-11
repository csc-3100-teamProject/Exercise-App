/* global cy, describe, it, expect */

describe('FormFlow calendar acceptance tests', () => {
    it('UI: a scheduled workout stays on the calendar after signing in again', () => {
        const username = 'runner-' + crypto.randomUUID()
        const email = username + '@example.test'
        const password = 'calendar-test-only'
        const workout = {
            name: 'Morning walk',
            category: 'Cardio',
            date: '2026-11-18',
            time: '18:00',
            completed: false,
        }

        function logIn() {
            cy.get('input[name=email]').type(email)
            cy.get('input[name=password]').type(password, { log: false })
            cy.contains('button', /^Log in$/i).click()
            cy.wait('@login').its('response.statusCode').should('equal', 200)
            cy.wait('@loadWorkouts').its('response.statusCode').should('equal', 200)
        }

        cy.request('POST', '/api/users', { username, email, password })
            .its('status').should('equal', 201)
        cy.intercept('POST', '**/api/auth/login').as('login')
        cy.intercept('GET', '**/api/users/*/workouts').as('loadWorkouts')
        cy.intercept('POST', '**/api/users/*/workouts').as('scheduleWorkout')

        // Keep the selected day the same on every run.
        cy.clock(new Date(2026, 10, 18, 12).getTime(), ['Date'])
        cy.visit('/')
        logIn()

        cy.contains('button', /^Calendar$/).click()
        cy.get('button[aria-label="Schedule a workout"]').click()
        cy.get('[role="dialog"][aria-label="Schedule workout"]').within(() => {
            cy.get('#workout-name').type(workout.name)
            cy.get('#workout-category').select(workout.category)
            cy.contains('button', /^Schedule workout$/).click()
        })

        cy.wait('@scheduleWorkout').then(({ response }) => {
            expect(response.statusCode).to.equal(201)
            expect(response.body).to.include(workout)
        })
        cy.contains('[role="status"]', 'Workout scheduled.').should('be.visible')
        cy.contains('h3', workout.name).should('be.visible')

        // Clear the local copy so the workout has to come back from the server.
        cy.visit('/', {
            onBeforeLoad(window) {
                window.localStorage.clear()
            },
        })
        logIn()
        cy.contains('button', /^Calendar$/).click()
        cy.contains('article', workout.name).within(() => {
            cy.contains('h3', workout.name).should('be.visible')
            cy.contains('p', 'Cardio').should('be.visible')
            cy.contains('button', 'Start workout').should('be.enabled')
        })
    })
})