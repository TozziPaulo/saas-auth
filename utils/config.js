const fs = require('fs')

function required(name) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} nao configurada`)
  return value
}

function readKey(valueName, pathName) {
  if (process.env[valueName]) return process.env[valueName].replace(/\\n/g, '\n')
  const keyPath = required(pathName)
  return fs.readFileSync(keyPath, 'utf8')
}

module.exports = {
  authDbName: process.env.AUTH_DB_NAME || 'auth-db',
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((value) => value.trim()).filter(Boolean),
  issuer: required('JWT_ISSUER'),
  activeKeyId: process.env.JWT_KEY_ID || 'v1',
  privateKey: readKey('JWT_PRIVATE_KEY', 'JWT_PRIVATE_KEY_PATH'),
  publicKey: readKey('JWT_PUBLIC_KEY', 'JWT_PUBLIC_KEY_PATH'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m'
}
