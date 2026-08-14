const connect = require('../db')
const { applicationDbName } = require('../utils/applications')
const config = require('../utils/config')

async function main() {
  const authDb = await connect(config.authDbName)
  await authDb.collection('users_ent').createIndex({ email: 1 }, { unique: true, name: 'uk_users_email' })
  await authDb.collection('applications').createIndex({ appId: 1 }, { unique: true, name: 'uk_app_id' })
  await authDb.collection('auth_identities').createIndex(
    { userId: 1, appId: 1 }, { unique: true, name: 'uk_auth_user_app' }
  )
  await authDb.collection('password_reset_tokens').createIndex(
    { tokenDigest: 1 }, { unique: true, name: 'uk_reset_digest' }
  )
  await authDb.collection('password_reset_tokens').createIndex(
    { expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_reset_tokens' }
  )
  const applications = await authDb.collection('applications').find({ status: 'active' }).toArray()
  for (const application of applications) {
    const db = await connect(applicationDbName(application))
    await db.collection('user_profiles').createIndex(
      { userId: 1, appId: 1 }, { unique: true, name: 'uk_profile_user_app' }
    )
    await db.collection('user_profiles').createIndex(
      { appId: 1, tenantId: 1 }, { name: 'idx_profile_app_tenant' }
    )
  }
  console.log(`Indices aplicados; ${applications.length} aplicacoes processadas`)
}

main().then(() => connect.close()).catch(async (error) => {
  console.error(error)
  await connect.close()
  process.exitCode = 1
})
