// server.js
const app = require('./app')

/* ======================================================
   SERVER
====================================================== */
const PORT = Number(process.env.PORT || 3000)
app.listen(PORT, () => {
    console.log(`Auth server rodando na porta ${PORT}`)
})
