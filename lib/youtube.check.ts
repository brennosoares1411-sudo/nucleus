import assert from 'node:assert/strict'
import { idDoYoutube, idNoTexto, lerTituloArtista } from './youtube.ts'

assert.equal(idDoYoutube('https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc'), 'dQw4w9WgXcQ')
assert.equal(idDoYoutube('https://youtu.be/dQw4w9WgXcQ?si=x'), 'dQw4w9WgXcQ')
assert.equal(idDoYoutube('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=RD'), 'dQw4w9WgXcQ')
assert.equal(idDoYoutube('m.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ')
assert.equal(idDoYoutube('Olha essa: https://music.youtube.com/watch?v=dQw4w9WgXcQ'), null) // texto em volta: a tela extrai o link antes
assert.equal(idNoTexto('Olha essa: https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=1 demais'), 'dQw4w9WgXcQ')
assert.equal(idDoYoutube('https://open.spotify.com/track/123'), null)
assert.equal(idDoYoutube('https://music.youtube.com/playlist?list=PL123'), null)
assert.deepEqual(lerTituloArtista('Never Gonna Give You Up', 'Rick Astley - Topic'), { titulo: 'Never Gonna Give You Up', artista: 'Rick Astley' })
assert.deepEqual(lerTituloArtista('Rick Astley - Never Gonna Give You Up (Official Music Video)', 'RickAstleyVEVO'), { titulo: 'Never Gonna Give You Up', artista: 'Rick Astley' })
console.log('youtube ok')
