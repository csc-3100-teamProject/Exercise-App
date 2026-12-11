// Only used by Cypress. All three tests share this temporary database.
import express from 'express'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'

export async function startAcceptanceSite(frontend) {
    // backend.js checks NODE_ENV when it is imported. Skip its normal startup.
    process.env.NODE_ENV = 'test'
    process.env.TOKEN_SECRET = randomUUID()
    const { default: api } = await import('../backend.js')
    const mongo = await MongoMemoryServer.create()
    let server

    async function stop() {
        try {
            if (server?.listening) {
                await new Promise((resolve) => server.close(resolve))
            }
        } finally {
            try {
                await mongoose.disconnect()
            } finally {
                await mongo.stop()
            }
        }
    }

    try {
        await mongoose.connect(mongo.getUri())
        const site = express()
        site.use('/api', api)
        site.use(frontend)
        server = site.listen(0, '127.0.0.1')
        await once(server, 'listening')
        return { url: 'http://127.0.0.1:' + server.address().port, stop }
    } catch (error) {
        await stop()
        throw error
    }
}
