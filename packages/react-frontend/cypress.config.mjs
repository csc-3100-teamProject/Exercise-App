import { defineConfig } from 'cypress'
import { createServer } from 'vite'
import { startAcceptanceSite } from '../backend/testing/acceptance-site.mjs'

export default defineConfig({
    e2e: {
        supportFile: false,
        specPattern: 'cypress/e2e/**/*.cy.js',
        async setupNodeEvents(on, config) {
            // Give the real React app and the real API the same local origin.
            process.env.VITE_API_URL = '/api'
            const vite = await createServer({
                root: config.projectRoot,
                mode: 'test',
                server: { middlewareMode: true, hmr: false },
            })
            try {
                const site = await startAcceptanceSite(vite.middlewares)
                config.baseUrl = site.url
                on('after:run', async () => {
                    try {
                        await site.stop()
                    } finally {
                        await vite.close()
                    }
                })
                return config
            } catch (error) {
                await vite.close()
                throw error
            }
        },
    },
})
