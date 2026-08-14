const { MongoClient } = require('mongodb')

const mongoUri = process.env.MONGO_URI

if (!mongoUri) {
  throw new Error('MONGO_URI nao configurada')
}

const client = new MongoClient(mongoUri)
let connectionPromise

async function ensureConnected() {
  if (!connectionPromise) {
    connectionPromise = client.connect().catch((error) => {
      connectionPromise = undefined
      throw error
    })
  }
  await connectionPromise
}

async function connect(dbName = 'auth-db') {
  await ensureConnected()
  return client.db(dbName)
}

connect.withTransaction = async function withTransaction(work) {
  await ensureConnected()
  const session = client.startSession()
  try {
    return await session.withTransaction(() => work(session))
  } finally {
    await session.endSession()
  }
}

connect.close = async function close() {
  await client.close()
  connectionPromise = undefined
}

module.exports = connect
