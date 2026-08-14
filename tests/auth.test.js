const { signInSchema, signUpSchema, resetRequestSchema, resetPasswordSchema } = require('../utils/schemaValidator')

describe('contrato multi-app', () => {
  test('normaliza email e appId sem alterar sua identidade', () => {
    const parsed = signUpSchema.parse({
      name: 'Usuario Teste', email: ' User@Example.COM ', password: 'Strong123@!', appId: ' ACADEMIA '
    })
    expect(parsed.email).toBe('user@example.com')
    expect(parsed.appId).toBe('academia')
  })

  test('rejeita appId que poderia virar outro nome de banco por sanitizacao', () => {
    expect(signInSchema.safeParse({ email: 'a@b.com', password: 'x', appId: '../academia' }).success).toBe(false)
    expect(signInSchema.safeParse({ email: 'a@b.com', password: 'x', appId: 'academia!' }).success).toBe(false)
  })

  test('reset request exige contexto da aplicacao', () => {
    expect(resetRequestSchema.safeParse({ email: 'user@example.com' }).success).toBe(false)
    expect(resetRequestSchema.safeParse({ email: 'user@example.com', appId: 'igreja' }).success).toBe(true)
  })

  test('reset usa somente token opaco e nova senha', () => {
    const result = resetPasswordSchema.safeParse({ token: 'a'.repeat(43), newPassword: 'Strong123@!' })
    expect(result.success).toBe(true)
    expect(resetPasswordSchema.safeParse({
      email: 'user@example.com', appId: 'igreja', token: 'a'.repeat(43), newPassword: 'Strong123@!'
    }).success).toBe(false)
  })
})
