// Gera as chaves VAPID das notificações e grava em .env.local, sem imprimir a chave privada.
// Rodar: node scripts/vapid.mjs   (depois copie as duas linhas do .env.local para a Vercel)
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import webpush from 'web-push'

if (existsSync('.env.local') && readFileSync('.env.local', 'utf8').includes('VAPID_PRIVATE_KEY=')) {
  console.log('Já existem chaves VAPID no .env.local; nada feito.')
  process.exit(0)
}
const { publicKey, privateKey } = webpush.generateVAPIDKeys()
appendFileSync('.env.local', `\nNEXT_PUBLIC_VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${privateKey}\n`)
console.log('Chaves gravadas em .env.local (a privada não foi mostrada).')
