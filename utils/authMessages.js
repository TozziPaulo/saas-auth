const AUTH_MESSAGES = {
  EMAIL_NOT_FOUND: {
    code: 'AUTH01',
    publicMessage: 'Credenciais inválidas',
    internalMessage: 'Email não encontrado'
  },

  INVALID_PASSWORD: {
    code: 'AUTH02',
    publicMessage: 'Credenciais inválidas',
    internalMessage: 'Senha inválida'
  },

  ACCOUNT_BLOCKED: {
    code: 'AUTH03',
    publicMessage: 'Conta temporariamente bloqueada',
    internalMessage: 'Conta bloqueada por excesso de tentativas'
  },

  LOGGIN_SUCCESS: {
    code: 'AUTH04',
    publicMessage: 'Login bem sucedido',
    internalMessage: 'Login bem sucedido'
  },

  INVALID_DATA: {
    code: 'AUTH05',
    publicMessage: 'Dados inválidos. Credenciais mau formatadas',
    internalMessage: 'Dados inválidos. Credenciais mau formatadas'
  }
}

module.exports = AUTH_MESSAGES
