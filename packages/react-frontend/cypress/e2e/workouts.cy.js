/* global cy, describe, beforeEach, it, expect */
// Every test starts with its own member. Nothing depends on test order.
describe('FormFlow workout acceptance tests', () => {
    let account
    let email
    const password = 'workout-test-only'
    const date = '2026-11-18'
    const plan = { name: 'Leg day', category: 'Strength', date, time: '17:00' }

    beforeEach(() => {
        const username = 'runner-' + crypto.randomUUID()
        email = username + '@example.test'
        cy.request('POST', '/api/users', { username, email, password }).then((res) => {
            expect(res.status).to.equal(201)
            expect(res.body.token).to.be.a('string').and.not.be.empty
            account = res.body
        })
    })

    function api(method, route, body) {
        return cy.request({
            method,
            url: '/api/users/' + account.id + route,
            headers: { Authorization: 'Bearer ' + account.token },
            body,
        })
    }

    it('UI: a member must log each set before finishing a workout', () => {
        cy.intercept('POST', '**/api/auth/login').as('login')
        cy.intercept('POST', '**/api/users/*/workouts').as('save')
        cy.visit('/')
        cy.get('input[name=email]').type(email)
        cy.get('input[name=password]').type(password, { log: false })
        cy.contains('button', /^Log in$/i).click()
        cy.wait('@login').its('response.statusCode').should('equal', 200)

        cy.contains('button', 'Start empty workout').click()
        cy.contains('label', 'Workout name').find('input').clear().type('Acceptance lift')
        cy.contains('label', 'Exercise name').find('input').type('Barbell bench press')
        cy.contains('button', 'Add exercise').click()
        cy.contains('label', 'Reps').find('input').type('8')
        cy.contains('label', 'Load (lb)').find('input').type('95')
        cy.contains('button', 'Add set').click()
        cy.contains('button', 'Log set 1').click()
        cy.contains('button', 'Finish workout').should('be.disabled')
        cy.contains('button', 'Log set 2').click()
        cy.contains('button', 'Finish workout').should('be.enabled').click()

        cy.wait('@save').then(({ response }) => {
            expect(response.statusCode).to.equal(201)
            expect(response.body.completed).to.equal(true)
            expect(response.body.exercises[0].setLogs).to.deep.equal([
                { reps: 8, weight: 95 }, { reps: 8, weight: 95 },
            ])
        })
        cy.contains('h1', 'Progress').should('be.visible')
        cy.contains('strong', 'Acceptance lift').should('be.visible')
    })

    it('GET API: the overview shows today’s scheduled workout, not tomorrow’s', () => {
        api('POST', '/workouts', plan)
        api('POST', '/workouts', { ...plan, name: 'Tomorrow', date: '2026-11-19' })
        api('GET', '/overview?date=' + date).then((res) => {
            expect(res.status).to.equal(200)
            expect(res.body.todaysPlan.map((item) => item.name)).to.deep.equal(['Leg day'])
            expect(res.body.weeklyGoal.completed).to.equal(0)
        })
    })

    it('POST API: a completed workout keeps the weight and reps of each set', () => {
        const sets = [{ reps: 8, weight: 95 }, { reps: 6, weight: 105 }]
        api('POST', '/workouts', {
            ...plan, completed: true,
            exercises: [{ name: 'Squat', trackingFormat: 'weight_reps', setLogs: sets }],
        }).then((res) => {
            expect(res.status).to.equal(201)
            expect(res.body.completed).to.equal(true)
            const id = res.body._id
            return api('GET', '/workouts').then((list) => {
                expect(list.status).to.equal(200)
                const saved = list.body.find((item) => item._id === id)
                expect(saved.name).to.equal('Leg day')
                expect(saved.exercises[0].setLogs).to.deep.equal(sets)
            })
        })
    })
})
