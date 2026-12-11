// Rodar: node lib/ics.check.ts
import assert from 'node:assert/strict'
import { lerIcs, linkIcs } from './ics.ts'

// Formato do Outlook/Microsoft 365: fuso do Windows com VTIMEZONE, reunião semanal com EXDATE e uma ocorrência movida.
const outlook = `BEGIN:VCALENDAR
METHOD:PUBLISH
PRODID:Microsoft Exchange Server 2010
VERSION:2.0
BEGIN:VTIMEZONE
TZID:E. South America Standard Time
BEGIN:STANDARD
DTSTART:16010101T000000
TZOFFSETFROM:-0300
TZOFFSETTO:-0300
END:STANDARD
END:VTIMEZONE
BEGIN:VEVENT
UID:040000008200E00074C5B7101A82E008000000001
SUMMARY:Daily do time
DTSTART;TZID=E. South America Standard Time:20261201T093000
DTEND;TZID=E. South America Standard Time:20261201T094500
RRULE:FREQ=WEEKLY;UNTIL=20261231T120000Z;INTERVAL=1;BYDAY=TU,TH;WKST=SU
EXDATE;TZID=E. South America Standard Time:20261208T093000
LOCATION:Microsoft Teams Meeting
DESCRIPTION:Entrar: https://teams.microsoft.com/l/meetup-join/19%3ameeting_abc%40thread.v2/0?context=x\\nOutro texto
ORGANIZER;CN=Ana Lima:mailto:ana@empresa.com
STATUS:CONFIRMED
END:VEVENT
BEGIN:VEVENT
UID:040000008200E00074C5B7101A82E008000000001
RECURRENCE-ID;TZID=E. South America Standard Time:20261210T093000
SUMMARY:Daily do time (mudou)
DTSTART;TZID=E. South America Standard Time:20261210T140000
DTEND;TZID=E. South America Standard Time:20261210T141500
END:VEVENT
BEGIN:VEVENT
UID:feriado-1
SUMMARY:Recesso
DTSTART;VALUE=DATE:20261224
DTEND;VALUE=DATE:20261226
END:VEVENT
BEGIN:VEVENT
UID:cancelada
SUMMARY:Reunião cancelada
STATUS:CANCELLED
DTSTART:20261215T170000Z
DTEND:20261215T180000Z
END:VEVENT
BEGIN:VEVENT
UID:velha
SUMMARY:Fora da janela
DTSTART:20250101T120000Z
DTEND:20250101T130000Z
END:VEVENT
END:VCALENDAR`

const ev = lerIcs(outlook, '2026-12-01T00:00:00Z', '2027-01-31T00:00:00Z')
const daily = ev.filter(e => e.serie_id).sort((a, b) => a.inicio!.localeCompare(b.inicio!))
// Ter/qui de dezembro: 1,3,8,10,15,17,22,24,29,31. Sem 8 (EXDATE). 31 às 09:30 SP = 12:30Z, depois do UNTIL (12:00Z): fica fora.
assert.deepEqual(daily.map(e => e.inicio!.slice(5, 16)), ['12-01T12:30', '12-03T12:30', '12-10T17:00', '12-15T12:30', '12-17T12:30', '12-22T12:30', '12-24T12:30', '12-29T12:30'])
assert.equal(daily[2].titulo, 'Daily do time (mudou)', 'ocorrência movida usa a exceção')
assert.equal(daily[0].fim!.slice(11, 16), '12:45')
assert.match(daily[0].meet_url!, /^https:\/\/teams\.microsoft\.com\/l\/meetup-join\//)
assert.equal(daily[0].organizador, 'Ana Lima')
assert.equal(new Set(ev.map(e => e.google_id)).size, ev.length, 'ids únicos')
const recesso = ev.find(e => e.titulo === 'Recesso')!
assert.deepEqual([recesso.dia_inicio, recesso.dia_fim, recesso.inicio], ['2026-12-24', '2026-12-26', null])
assert.ok(!ev.some(e => e.titulo === 'Reunião cancelada'), 'cancelada some')
assert.ok(!ev.some(e => e.titulo === 'Fora da janela'), 'fora da janela some')

// Google Workspace: fuso IANA sem VTIMEZONE (vai pelo Intl), mensal no 2º dia útil, e horário flutuante (= São Paulo).
const google = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:abc@google.com
SUMMARY:1:1 com gestor
DTSTART;TZID=America/New_York:20261207T100000
DTEND;TZID=America/New_York:20261207T103000
RRULE:FREQ=MONTHLY;BYDAY=1MO;COUNT=3
DESCRIPTION:https://meet.google.com/abc-defg-hij
END:VEVENT
BEGIN:VEVENT
UID:flutuante
SUMMARY:Almoço
DTSTART:20261211T120000
DTEND:20261211T130000
END:VEVENT
END:VCALENDAR`
const g = lerIcs(google, '2026-12-01T00:00:00Z', '2027-06-01T00:00:00Z')
const um = g.filter(e => e.serie_id === 'abc@google.com')
// Nova York: dez e jan em EST (-5) = 15:00Z; 1ª segunda de fev = 01/02.
assert.deepEqual(um.map(e => e.inicio!.slice(0, 16)), ['2026-12-07T15:00', '2027-01-04T15:00', '2027-02-01T15:00'])
assert.equal(um[0].meet_url, 'https://meet.google.com/abc-defg-hij')
assert.equal(g.find(e => e.titulo === 'Almoço')!.inicio, '2026-12-11T15:00:00.000Z')

// Links
assert.equal(linkIcs('webcal://outlook.office365.com/owa/calendar/x/calendar.ics'), 'https://outlook.office365.com/owa/calendar/x/calendar.ics')
assert.throws(() => linkIcs('http://127.0.0.1/a.ics'))
assert.throws(() => linkIcs('file:///etc/passwd'))
console.log('ics ok')
