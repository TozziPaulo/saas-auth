const connect = require('../db')
const config = require('./config')

async function getActiveApplication(appId, options = {}) {
  const authDb = await connect(config.authDbName)
  return authDb.collection('applications').findOne(
    { appId, status: 'active' },
    options
  )
}

function applicationDbName(application) {
  if (!/^[a-z0-9][a-z0-9_-]{1,62}$/.test(application.dbName)) {
    throw new Error('Nome de banco invalido no cadastro da aplicacao')
  }
  return application.dbName
}

module.exports = { getActiveApplication, applicationDbName }
