// node lib/instagram.check.ts
import assert from 'node:assert/strict'
import { codigoDoPost, videoDoEmbed } from './instagram.ts'

assert.equal(codigoDoPost('/reel/DeKvJ8UuUeM/'), 'DeKvJ8UuUeM')
assert.equal(codigoDoPost('/fulana/p/A_b-1/'), 'A_b-1')
assert.equal(codigoDoPost('/fulana/'), null)
const E = String.raw`x\",\"video_url\":\"https:\\\/\\\/scontent-a.cdninstagram.com\\\/o1\\\/v.mp4?_nc_cat=1\\u0026oh=2\",\"y\":1`
assert.equal(videoDoEmbed(E), 'https://scontent-a.cdninstagram.com/o1/v.mp4?_nc_cat=1&oh=2')
assert.equal(videoDoEmbed(E.replace('cdninstagram.com', 'exemplo.com')), null)
assert.equal(videoDoEmbed('sem vídeo'), null)
console.log('ok')
