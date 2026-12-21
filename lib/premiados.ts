// Discos premiados para a fileira do Descobrir. Lista fixa (vencedores, pelo ano da premiação): não depende de nenhuma fonte fora do ar.
const G = 'Grammy de álbum do ano', L = 'Grammy Latino de álbum do ano', M = 'Grammy Latino de MPB', P = 'Mercury Prize'
export const PREMIADOS: [premio: string, ano: number, titulo: string, artista: string][] = [
  [G, 2025, 'Cowboy Carter', 'Beyoncé'], [G, 2024, 'Midnights', 'Taylor Swift'], [G, 2023, "Harry's House", 'Harry Styles'], [G, 2022, 'We Are', 'Jon Batiste'], [G, 2021, 'Folklore', 'Taylor Swift'],
  [G, 2020, 'When We All Fall Asleep, Where Do We Go?', 'Billie Eilish'], [G, 2019, 'Golden Hour', 'Kacey Musgraves'], [G, 2018, '24K Magic', 'Bruno Mars'], [G, 2017, '25', 'Adele'], [G, 2016, '1989', 'Taylor Swift'],
  [G, 2015, 'Morning Phase', 'Beck'], [G, 2014, 'Random Access Memories', 'Daft Punk'], [G, 2012, '21', 'Adele'], [G, 2011, 'The Suburbs', 'Arcade Fire'], [G, 2008, 'River: The Joni Letters', 'Herbie Hancock'],
  [G, 2003, 'Come Away With Me', 'Norah Jones'], [G, 1999, 'The Miseducation of Lauryn Hill', 'Lauryn Hill'], [G, 1988, 'The Joshua Tree', 'U2'], [G, 1987, 'Graceland', 'Paul Simon'], [G, 1984, 'Thriller', 'Michael Jackson'],
  [G, 1978, 'Rumours', 'Fleetwood Mac'], [G, 1977, 'Songs in the Key of Life', 'Stevie Wonder'], [G, 1974, 'Innervisions', 'Stevie Wonder'], [G, 1965, 'Getz/Gilberto', 'Stan Getz'],
  [L, 2025, 'DeBÍ TiRAR MáS FOToS', 'Bad Bunny'], [L, 2023, 'Mañana Será Bonito', 'Karol G'], [L, 2022, 'MOTOMAMI', 'Rosalía'], [L, 2020, 'Un Canto por México, Vol. 1', 'Natalia Lafourcade'], [L, 2019, 'El Mal Querer', 'Rosalía'],
  [M, 2022, 'Indigo Borboleta Anil', 'Liniker'], [M, 2019, 'OK OK OK', 'Gilberto Gil'], [M, 2018, 'Caravanas', 'Chico Buarque'],
  [P, 2024, 'This Could Be Texas', 'English Teacher'], [P, 2023, "Where I'm Meant To Be", 'Ezra Collective'], [P, 2022, 'Sometimes I Might Be Introvert', 'Little Simz'], [P, 2021, 'Collapsed in Sunbeams', 'Arlo Parks'], [P, 2020, 'KIWANUKA', 'Michael Kiwanuka'],
  [P, 2019, 'PSYCHODRAMA', 'Dave'], [P, 2018, 'Visions Of A Life', 'Wolf Alice'], [P, 2017, 'Process', 'Sampha'], [P, 2013, 'Overgrown', 'James Blake'], [P, 2012, 'An Awesome Wave', 'alt-J'], [P, 2011, 'Let England Shake', 'PJ Harvey'],
  [P, 2008, 'The Seldom Seen Kid', 'Elbow'], [P, 2003, 'Boy In Da Corner', 'Dizzee Rascal'], [P, 1995, 'Dummy', 'Portishead'], [P, 1992, 'Screamadelica', 'Primal Scream'],
]
