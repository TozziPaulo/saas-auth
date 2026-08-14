const { z } = require('zod')

const appId = z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_-]{1,62}$/)
const email = z.string().trim().toLowerCase().email()
const password = z.string().min(10).max(100)

const signUpSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  password,
  appId
}).strict()

const signInSchema = z.object({ email, password: z.string().min(1).max(100), appId }).strict()
const resetRequestSchema = z.object({ email, appId }).strict()
const resetPasswordSchema = z.object({
  token: z.string().min(32).max(256),
  newPassword: password
}).strict()

module.exports = { signInSchema, signUpSchema, resetRequestSchema, resetPasswordSchema }
