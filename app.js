const crypto = require('crypto')
const express = require('express')
const argon2 = require('argon2')
const jwt = require('jsonwebtoken')
const helmet = require('helmet')
const cors = require('cors')
const PasswordValidator = require('password-validator')
const connect = require('./db')
const config = require('./utils/config')
const logger = require('./utils/logger')
const { getActiveApplication, applicationDbName } = require('./utils/applications')
const { signInSchema, signUpSchema, resetRequestSchema, resetPasswordSchema } = require('./utils/schemaValidator')

const app = express()
app.use(express.json({ limit: '32kb' }))
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) return callback(null, true)
    return callback(null, false)
  }
}))

const passwordSchema = new PasswordValidator()
passwordSchema.is().min(10).is().max(100).has().uppercase().has().lowercase()
  .has().digits().has().symbols().has().not().spaces()

function validPassword(password) {
  return passwordSchema.validate(password, { list: true }).length === 0
}

async function authMiddleware(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Token ausente' })
  try {
    const payload = jwt.verify(token, config.publicKey, {
      algorithms: ['RS256'], issuer: config.issuer
    })
    const application = await getActiveApplication(payload.appId)
    if (!application || payload.aud !== application.audience) {
      return res.status(401).json({ error: 'Token invalido' })
    }
    req.auth = {
      userId: payload.sub, appId: payload.appId, tenantId: payload.tenantId,
      roleId: payload.roleId, scopes: payload.scope || ''
    }
    req.application = application
    next()
  } catch (error) {
    return res.status(401).json({ error: 'Token invalido' })
  }
}

app.get('/members', authMiddleware, async (req, res) => {
  try {
    const db = await connect(applicationDbName(req.application))
    const members = await db.collection('user_profiles').find({
      appId: req.auth.appId, tenantId: req.auth.tenantId
    }).toArray()
    return res.json(members)
  } catch (error) {
    logger.error('Erro ao buscar membros', { error: error.message })
    return res.status(500).json({ error: 'Erro interno' })
  }
})

app.post('/signup', async (req, res) => {
  const parsed = signUpSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Dados invalidos' })
  const { name, email, password, appId } = parsed.data
  if (!validPassword(password)) return res.status(400).json({ error: 'Senha invalida' })

  try {
    const application = await getActiveApplication(appId)
    if (!application) return res.status(400).json({ error: 'Aplicacao invalida' })
    const authDb = await connect(config.authDbName)
    const appDb = await connect(applicationDbName(application))
    const passwordHash = await argon2.hash(password)

    await connect.withTransaction(async (session) => {
      await authDb.collection('users_ent').updateOne(
        { email },
        { $setOnInsert: { email, emailVerified: false, status: 'active', createdAt: new Date() } },
        { upsert: true, session }
      )
      const user = await authDb.collection('users_ent').findOne({ email }, { session })
      await authDb.collection('auth_identities').insertOne({
        userId: user._id, appId, status: 'active', role: 'user', passwordHash,
        failedAttempts: 0, passwordChangedAt: new Date(), createdAt: new Date()
      }, { session })
      await appDb.collection('user_profiles').insertOne({
        userId: user._id, name, appId,
        tenantId: application.defaultTenantId || 'default', createdAt: new Date()
      }, { session })
    })
    return res.status(201).json({ message: 'Signup ok' })
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: 'Usuario ja cadastrado neste app' })
    logger.error('Erro no signup', { error: error.message })
    return res.status(500).json({ error: 'Erro interno' })
  }
})

app.post('/signin', async (req, res) => {
  const parsed = signInSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Dados invalidos' })
  const { email, password, appId } = parsed.data

  try {
    const application = await getActiveApplication(appId)
    if (!application) return res.status(401).json({ error: 'Credenciais invalidas' })
    const authDb = await connect(config.authDbName)
    const appDb = await connect(applicationDbName(application))
    const user = await authDb.collection('users_ent').findOne({ email, status: 'active' })
    if (!user) return res.status(401).json({ error: 'Credenciais invalidas' })
    const identity = await authDb.collection('auth_identities').findOne({
      userId: user._id, appId, status: 'active'
    })
    if (!identity || !(await argon2.verify(identity.passwordHash, password))) {
      return res.status(401).json({ error: 'Credenciais invalidas' })
    }
    const profile = await appDb.collection('user_profiles').findOne({ userId: user._id, appId })
    if (!profile) return res.status(401).json({ error: 'Perfil nao encontrado' })

    const token = jwt.sign({
      appId, roleId: identity.role, tenantId: profile.tenantId,
      scope: identity.scopes?.join(' ') || '', jti: crypto.randomUUID()
    }, config.privateKey, {
      algorithm: 'RS256', expiresIn: config.accessTokenTtl, keyid: config.activeKeyId,
      issuer: config.issuer, audience: application.audience, subject: user._id.toString()
    })
    return res.json({ token, tokenType: 'Bearer', expiresIn: config.accessTokenTtl })
  } catch (error) {
    logger.error('Erro no signin', { error: error.message })
    return res.status(500).json({ error: 'Erro interno' })
  }
})

app.post('/password-reset-request', async (req, res) => {
  const parsed = resetRequestSchema.safeParse(req.body)
  const publicResponse = { message: 'Se a conta existir, um email sera enviado.' }
  if (!parsed.success) return res.status(200).json(publicResponse)
  const { email, appId } = parsed.data
  try {
    const application = await getActiveApplication(appId)
    if (!application) return res.status(200).json(publicResponse)
    const authDb = await connect(config.authDbName)
    const user = await authDb.collection('users_ent').findOne({ email, status: 'active' })
    if (!user) return res.status(200).json(publicResponse)
    const identity = await authDb.collection('auth_identities').findOne({ userId: user._id, appId, status: 'active' })
    if (!identity) return res.status(200).json(publicResponse)

    const token = crypto.randomBytes(32).toString('base64url')
    const tokenDigest = crypto.createHash('sha256').update(token).digest('hex')
    await authDb.collection('password_reset_tokens').updateMany(
      { userId: user._id, appId, usedAt: null }, { $set: { usedAt: new Date(), reason: 'superseded' } }
    )
    await authDb.collection('password_reset_tokens').insertOne({
      userId: user._id, appId, tokenDigest, tokenHash: await argon2.hash(token),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), usedAt: null, createdAt: new Date()
    })
    // Integrar o provedor de email aqui; nunca registrar o token em log.
    return res.status(200).json(publicResponse)
  } catch (error) {
    logger.error('Erro ao solicitar reset', { error: error.message })
    return res.status(200).json(publicResponse)
  }
})

app.post('/password-reset', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body)
  if (!parsed.success || !validPassword(parsed.data?.newPassword)) {
    return res.status(400).json({ error: 'Dados invalidos' })
  }
  const { token, newPassword } = parsed.data
  try {
    const authDb = await connect(config.authDbName)
    const tokenDigest = crypto.createHash('sha256').update(token).digest('hex')
    const record = await authDb.collection('password_reset_tokens').findOne({
      tokenDigest, usedAt: null, expiresAt: { $gt: new Date() }
    })
    if (!record || !(await argon2.verify(record.tokenHash, token))) {
      return res.status(400).json({ error: 'Token invalido ou expirado' })
    }

    const newHash = await argon2.hash(newPassword)
    await connect.withTransaction(async (session) => {
      const consumed = await authDb.collection('password_reset_tokens').updateOne(
        { _id: record._id, usedAt: null, expiresAt: { $gt: new Date() } },
        { $set: { usedAt: new Date() } }, { session }
      )
      if (consumed.modifiedCount !== 1) throw new Error('RESET_TOKEN_ALREADY_USED')
      const changed = await authDb.collection('auth_identities').updateOne(
        { userId: record.userId, appId: record.appId, status: 'active' },
        { $set: { passwordHash: newHash, passwordChangedAt: new Date() }, $inc: { passwordVersion: 1 } },
        { session }
      )
      if (changed.modifiedCount !== 1) throw new Error('IDENTITY_NOT_FOUND')
      await authDb.collection('sessions').deleteMany({ userId: record.userId, appId: record.appId }, { session })
    })
    return res.json({ message: 'Senha atualizada com sucesso' })
  } catch (error) {
    logger.warn('Falha ao consumir reset', { error: error.message })
    return res.status(400).json({ error: 'Token invalido ou expirado' })
  }
})

app.get('/.well-known/jwks.json', (req, res) => {
  const publicJwk = crypto.createPublicKey(config.publicKey).export({ format: 'jwk' })
  res.json({ keys: [{
    kty: 'RSA', use: 'sig', kid: config.activeKeyId, alg: 'RS256',
    n: publicJwk.n, e: publicJwk.e
  }] })
})

app.get('/role-resources', authMiddleware, async (req, res) => {
  try {
    const db = await connect(applicationDbName(req.application))
    const pipeline = [
      { $match: { roleId: req.auth.roleId } },
      { $lookup: { from: 'resources', localField: 'resourceIds', foreignField: 'resourceId', as: 'resources' } },
      { $unwind: '$resources' },
      { $lookup: { from: 'resource_groups', localField: 'resources.groupId', foreignField: 'groupId', as: 'group' } },
      { $unwind: '$group' },
      { $group: { _id: '$group.groupId', groupTitle: { $first: '$group.title' },
        groupIcon: { $first: '$group.icon' }, groupPosition: { $first: '$group.position' },
        resources: { $push: { resourceId: '$resources.resourceId', name: '$resources.name', uri: '$resources.uri' } }
      } },
      { $sort: { groupPosition: 1 } }
    ]
    return res.json(await db.collection('role_resources').aggregate(pipeline).toArray())
  } catch (error) {
    logger.error('Erro ao buscar recursos', { error: error.message })
    return res.status(500).json({ error: 'Erro interno' })
  }
})

module.exports = app
