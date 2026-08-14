const connect = require('../db')
const config = require('../utils/config')

async function main() {
  const [appId, dbName, audience, defaultTenantId = 'default'] = process.argv.slice(2)
  if (![appId, dbName, audience].every(Boolean)) {
    throw new Error('Uso: node scripts/register-app.js <appId> <dbName> <audience> [defaultTenantId]')
  }
  if (!/^[a-z0-9][a-z0-9_-]{1,62}$/.test(appId) || !/^[a-z0-9][a-z0-9_-]{1,62}$/.test(dbName)) {
    throw new Error('appId e dbName devem usar apenas a-z, 0-9, _ e -')
  }
  const db = await connect(config.authDbName)
  await db.collection('applications').updateOne(
    { appId },
    { $set: { dbName, audience, defaultTenantId, status: 'active', updatedAt: new Date() },
      $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  )
  console.log(`Aplicacao ${appId} registrada`)
}

main().then(() => connect.close()).catch(async (error) => {
  console.error(error)
  await connect.close()
  process.exitCode = 1
})
