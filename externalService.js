const express = require('express');
const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');

const app = express();
app.use(express.json());

// Configura client JWKS (aponta para seu auth server)
const client = jwksClient({
  jwksUri: 'http://localhost:3000/.well-known/jwks.json' // Auth server JWKS endpoint
});

// Função para pegar a chave correta
function getKey(header, callback) {
  client.getSigningKey(header.kid, (err, key) => {
    if (err) return callback(err);

    const signingKey = key.getPublicKey();
    callback(null, signingKey, key); // Passamos também o objeto key completo para log
  });
}

// Middleware de autenticação
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token ausente' });

  jwt.verify(token, getKey, { algorithms: ['RS256'] }, (err, decoded) => {
    if (err) return res.status(401).json({ error: 'Token inválido' });

    req.auth = decoded;
    next();
  });
}

// Rota de teste que mostra a chave usada
app.get('/validate-token', authMiddleware, (req, res) => {
  const token = req.headers.authorization.split(' ')[1];
  const decodedHeader = JSON.parse(
    Buffer.from(token.split('.')[0], 'base64').toString('utf8')
  );

  client.getSigningKey(decodedHeader.kid, (err, key) => {
    if (err) return res.status(500).json({ error: 'Erro ao obter chave' });

    const signingKey = key.getPublicKey();
    console.log('Chave pública usada na validação:');
    console.log(signingKey);

    res.json({
      message: 'Token validado com sucesso!',
      user: req.auth,
      publicKeyUsed: signingKey
    });
  });
});

app.listen(5000, () => console.log('External service rodando na porta 5000'));
