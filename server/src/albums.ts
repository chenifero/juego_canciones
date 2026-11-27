import type { AlbumInfo } from '../../shared/types.ts'
import type { MusicProvider } from './music/provider.ts'
import { config } from './config.ts'
import { readJson, writeJson } from './store.ts'

/**
 * Álbumes famosos para el juego de las carátulas: [álbum, artista]. Portadas que la gente reconoce,
 * de todas las épocas. Cuantos más haya, menos se repiten (y a cada jugador no se le repite ninguno
 * hasta haberlos visto todos). El nombre tiene que ser el de Spotify; si no lo encuentra, se salta.
 */
export const FAMOUS_ALBUMS: [string, string][] = [
  // Clásicos internacionales
  ['Abbey Road', 'The Beatles'],
  ["Sgt. Pepper's Lonely Hearts Club Band", 'The Beatles'],
  ['Revolver', 'The Beatles'],
  ['Let It Be', 'The Beatles'],
  ['Thriller', 'Michael Jackson'],
  ['Bad', 'Michael Jackson'],
  ['Off the Wall', 'Michael Jackson'],
  ['Dangerous', 'Michael Jackson'],
  ['The Dark Side of the Moon', 'Pink Floyd'],
  ['The Wall', 'Pink Floyd'],
  ['Back in Black', 'AC/DC'],
  ['Highway to Hell', 'AC/DC'],
  ['Rumours', 'Fleetwood Mac'],
  ['Born in the U.S.A.', 'Bruce Springsteen'],
  ['Hotel California', 'Eagles'],
  ['Appetite for Destruction', "Guns N' Roses"],
  ['Purple Rain', 'Prince'],
  ['A Night at the Opera', 'Queen'],
  ['Led Zeppelin IV', 'Led Zeppelin'],
  ['The Rise and Fall of Ziggy Stardust and the Spiders from Mars', 'David Bowie'],
  ['London Calling', 'The Clash'],
  ['Sticky Fingers', 'The Rolling Stones'],
  ['Brothers in Arms', 'Dire Straits'],
  ['Synchronicity', 'The Police'],
  ['The Joshua Tree', 'U2'],
  ['Achtung Baby', 'U2'],
  ['Like a Prayer', 'Madonna'],
  ['True Blue', 'Madonna'],
  ['Ray of Light', 'Madonna'],
  ['Confessions on a Dance Floor', 'Madonna'],
  ['Slippery When Wet', 'Bon Jovi'],
  ['Hysteria', 'Def Leppard'],
  ['Master of Puppets', 'Metallica'],
  ['The Queen Is Dead', 'The Smiths'],
  // Rock de los 90 a hoy
  ['Nevermind', 'Nirvana'],
  ['In Utero', 'Nirvana'],
  ['Ten', 'Pearl Jam'],
  ["(What's the Story) Morning Glory?", 'Oasis'],
  ['Definitely Maybe', 'Oasis'],
  ['OK Computer', 'Radiohead'],
  ['Kid A', 'Radiohead'],
  ['Californication', 'Red Hot Chili Peppers'],
  ['Blood Sugar Sex Magik', 'Red Hot Chili Peppers'],
  ['By the Way', 'Red Hot Chili Peppers'],
  ['Hybrid Theory', 'Linkin Park'],
  ['Meteora', 'Linkin Park'],
  ['American Idiot', 'Green Day'],
  ['Dookie', 'Green Day'],
  ['Parachutes', 'Coldplay'],
  ['A Rush of Blood to the Head', 'Coldplay'],
  ['X&Y', 'Coldplay'],
  ['Viva la Vida or Death and All His Friends', 'Coldplay'],
  ['Is This It', 'The Strokes'],
  ['Hot Fuss', 'The Killers'],
  ['Elephant', 'The White Stripes'],
  ['AM', 'Arctic Monkeys'],
  ["Whatever People Say I Am, That's What I'm Not", 'Arctic Monkeys'],
  ['Demon Days', 'Gorillaz'],
  ['Fallen', 'Evanescence'],
  ['Toxicity', 'System of a Down'],
  ['Night Visions', 'Imagine Dragons'],
  ['Evolve', 'Imagine Dragons'],
  ['Currents', 'Tame Impala'],
  // Pop
  ['...Baby One More Time', 'Britney Spears'],
  ['Oops!... I Did It Again', 'Britney Spears'],
  ['Spice', 'Spice Girls'],
  ['Millennium', 'Backstreet Boys'],
  ['Dangerously in Love', 'Beyoncé'],
  ['Lemonade', 'Beyoncé'],
  ['Renaissance', 'Beyoncé'],
  ['Good Girl Gone Bad', 'Rihanna'],
  ['Anti', 'Rihanna'],
  ['The Fame', 'Lady Gaga'],
  ['Born This Way', 'Lady Gaga'],
  ['19', 'Adele'],
  ['21', 'Adele'],
  ['25', 'Adele'],
  ['Fearless', 'Taylor Swift'],
  ['1989', 'Taylor Swift'],
  ['Lover', 'Taylor Swift'],
  ['Folklore', 'Taylor Swift'],
  ['Midnights', 'Taylor Swift'],
  ['Teenage Dream', 'Katy Perry'],
  ['Doo-Wops & Hooligans', 'Bruno Mars'],
  ['24K Magic', 'Bruno Mars'],
  ['Starboy', 'The Weeknd'],
  ['After Hours', 'The Weeknd'],
  ['Future Nostalgia', 'Dua Lipa'],
  ['Dua Lipa', 'Dua Lipa'],
  ['When We All Fall Asleep, Where Do We Go?', 'Billie Eilish'],
  ['Happier Than Ever', 'Billie Eilish'],
  ['Hit Me Hard and Soft', 'Billie Eilish'],
  ['Fine Line', 'Harry Styles'],
  ["Harry's House", 'Harry Styles'],
  ['Sour', 'Olivia Rodrigo'],
  ['Purpose', 'Justin Bieber'],
  ["Short n' Sweet", 'Sabrina Carpenter'],
  ['Endless Summer Vacation', 'Miley Cyrus'],
  ['Sweetener', 'Ariana Grande'],
  ['thank u, next', 'Ariana Grande'],
  ['Brat', 'Charli xcx'],
  ['Back to Black', 'Amy Winehouse'],
  ['Frank', 'Amy Winehouse'],
  ['Born to Die', 'Lana Del Rey'],
  ['Ultraviolence', 'Lana Del Rey'],
  ['Pure Heroine', 'Lorde'],
  ['Melodrama', 'Lorde'],
  ['Songs About Jane', 'Maroon 5'],
  // Rap
  ['The Marshall Mathers LP', 'Eminem'],
  ['The Eminem Show', 'Eminem'],
  ['Recovery', 'Eminem'],
  ["Get Rich or Die Tryin'", '50 Cent'],
  ['good kid, m.A.A.d city', 'Kendrick Lamar'],
  ['To Pimp a Butterfly', 'Kendrick Lamar'],
  ['DAMN.', 'Kendrick Lamar'],
  ['Views', 'Drake'],
  ['Scorpion', 'Drake'],
  ['Astroworld', 'Travis Scott'],
  ['The College Dropout', 'Kanye West'],
  ['Graduation', 'Kanye West'],
  ['My Beautiful Dark Twisted Fantasy', 'Kanye West'],
  ['Speakerboxxx/The Love Below', 'OutKast'],
  ['2001', 'Dr. Dre'],
  ['Illmatic', 'Nas'],
  ['Ready to Die', 'The Notorious B.I.G.'],
  ['All Eyez on Me', '2Pac'],
  ['beerbongs & bentleys', 'Post Malone'],
  ["Hollywood's Bleeding", 'Post Malone'],
  // Electrónica
  ['Random Access Memories', 'Daft Punk'],
  ['Discovery', 'Daft Punk'],
  ['Homework', 'Daft Punk'],
  ['True', 'Avicii'],
  ['Stories', 'Avicii'],
  ['Nothing but the Beat', 'David Guetta'],
  ['18 Months', 'Calvin Harris'],
  ['Play', 'Moby'],
  ['The Fat of the Land', 'The Prodigy'],
  // Latino
  ['Un Verano Sin Ti', 'Bad Bunny'],
  ['YHLQMDLG', 'Bad Bunny'],
  ['X 100PRE', 'Bad Bunny'],
  ['Nadie Sabe Lo Que Va a Pasar Mañana', 'Bad Bunny'],
  ['DeBÍ TiRAR MáS FOToS', 'Bad Bunny'],
  ['Mañana Será Bonito', 'Karol G'],
  ['KG0516', 'Karol G'],
  ['Barrio Fino', 'Daddy Yankee'],
  ['Vibras', 'J Balvin'],
  ['Colores', 'J Balvin'],
  ['Papi Juancho', 'Maluma'],
  ['Vida', 'Luis Fonsi'],
  ['Pies Descalzos', 'Shakira'],
  ['¿Dónde Están los Ladrones?', 'Shakira'],
  ['Laundry Service', 'Shakira'],
  ['Fijación Oral, Vol. 1', 'Shakira'],
  ['Sale el Sol', 'Shakira'],
  ['Las Mujeres Ya No Lloran', 'Shakira'],
  ['Vuelve', 'Ricky Martin'],
  ['Mi Sangre', 'Juanes'],
  ['¿Dónde Jugarán los Niños?', 'Maná'],
  ['Sueños Líquidos', 'Maná'],
  ['Formula, Vol. 1', 'Romeo Santos'],
  ['Euphoria', 'Enrique Iglesias'],
  ['Donde Quiero Estar', 'Quevedo'],
  // Español
  ['Motomami', 'Rosalía'],
  ['El Mal Querer', 'Rosalía'],
  ['Los Ángeles', 'Rosalía'],
  ['El Madrileño', 'C. Tangana'],
  ['Mecano', 'Mecano'],
  ['Entre el Cielo y el Suelo', 'Mecano'],
  ['Descanso Dominical', 'Mecano'],
  ['Aidalai', 'Mecano'],
  ['Hombres G', 'Hombres G'],
  ['La Cagaste... Burt Lancaster', 'Hombres G'],
  ['Senderos de Traición', 'Héroes del Silencio'],
  ['El Espíritu del Vino', 'Héroes del Silencio'],
  ['Avalancha', 'Héroes del Silencio'],
  ['Más', 'Alejandro Sanz'],
  ['El Alma al Aire', 'Alejandro Sanz'],
  ['Estopa', 'Estopa'],
  ['Destrangis', 'Estopa'],
  ['La Calle Es Tuya', 'Estopa'],
  ['Estados de Ánimo', 'El Canto del Loco'],
  ['Zapatillas', 'El Canto del Loco'],
  ['Personas', 'El Canto del Loco'],
  ['El Viaje de Copperpot', 'La Oreja de Van Gogh'],
  ['Lo que te conté mientras te hacías la dormida', 'La Oreja de Van Gogh'],
  ['Guapa', 'La Oreja de Van Gogh'],
  ['La Flaca', 'Jarabe de Palo'],
  ['Por la Boca Vive el Pez', 'Fito y Fitipaldis'],
  ['Lo Más Lejos a Tu Lado', 'Fito y Fitipaldis'],
  ['Agila', 'Extremoduro'],
  ['La Ley Innata', 'Extremoduro'],
  ['Yo, Minoría Absoluta', 'Extremoduro'],
  ['Sin Documentos', 'Los Rodríguez'],
  ['19 Días y 500 Noches', 'Joaquín Sabina'],
  ['Física y Química', 'Joaquín Sabina'],
  ['Pájaros de Barro', 'Manolo García'],
  ['Corazón Latino', 'David Bisbal'],
  ['Que el Cielo Espere Sentao', 'Melendi'],
  ['Animales', 'Pereza'],
  ['Pájaros en la Cabeza', 'Amaral'],
  ['Estrella de Mar', 'Amaral'],
  ['Pablo Alborán', 'Pablo Alborán'],
  ['Terral', 'Pablo Alborán'],
  ['La Leyenda del Tiempo', 'Camarón de la Isla'],
  ['Alpha', 'Aitana'],
  ['Super 8', 'Los Planetas'],
]

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')

/**
 * El mejor candidato: mismo álbum y mismo artista, con portada.
 * El artista tiene que ser exactamente uno de los del álbum: «The Beatles Complete On Ukulele»
 * o «Eagles Experience» contienen el nombre pero son grupos de versiones con otra portada.
 * Las ediciones remasterizadas valen (misma portada); las de directo no.
 */
export function bestAlbum(name: string, artist: string, found: AlbumInfo[]): AlbumInfo | null {
  const n = norm(name)
  const a = norm(artist)
  const ok = found.filter((f) => f.cover && f.artist.split(', ').some((x) => norm(x) === a))
  const edition = ok.filter((f) => norm(f.name).startsWith(n) && !/\blive\b|\ben directo\b|\ben vivo\b/i.test(f.name))
  return ok.find((f) => norm(f.name) === n) ?? edition[0] ?? null
}

// El simulador inventa sus portadas: van aparte para que no se cuelen en el juego con Spotify
const FILE = config.mock ? 'albums-mock.json' : 'albums.json'
/** Búsquedas de portadas a la vez (pocas, para no gastar el cupo de Spotify de golpe). */
const AT_ONCE = 3
/** Los álbumes que no se encontraron se vuelven a buscar como mucho cada 12 h. */
const RETRY_MS = 12 * 60 * 60_000

const keyOf = (name: string, artist: string) => `${norm(name)}|${norm(artist)}`
/** Portadas ya encontradas. Se guardan en data/ para no buscarlas otra vez tras cada reinicio. */
const found = new Map<string, AlbumInfo>(Object.entries(readJson<Record<string, AlbumInfo>>(FILE) ?? {}))
let triedAt = 0
let loading: Promise<void> | null = null

/** Lo que hay en la lista y ya tiene portada (si se quita uno de la lista, deja de salir). */
function current(): AlbumInfo[] {
  return FAMOUS_ALBUMS.flatMap(([name, artist]) => {
    const a = found.get(keyOf(name, artist))
    return a ? [a] : []
  })
}

/**
 * Las portadas de la lista. Busca en segundo plano las que falten (unas pocas a la vez) y solo
 * hace esperar a quien juega si aún no hay bastantes para montar la partida.
 */
export async function famousAlbums(music: MusicProvider, minNeeded: number): Promise<AlbumInfo[]> {
  const missing = FAMOUS_ALBUMS.filter(([name, artist]) => !found.has(keyOf(name, artist)))
  const wait = current().length < minNeeded ? 60 * 60_000 : RETRY_MS
  if (missing.length && !loading && Date.now() - triedAt > wait) {
    triedAt = Date.now()
    let ready: () => void = () => {}
    const enough = new Promise<void>((r) => (ready = r))
    const todo = [...missing]
    const worker = async () => {
      for (let next = todo.shift(); next; next = todo.shift()) {
        const [name, artist] = next
        try {
          const hit = bestAlbum(name, artist, await music.searchAlbums(name, artist))
          // Se enseña el nombre limpio de la lista, no «(Deluxe Edition)»
          if (hit) found.set(keyOf(name, artist), { name, artist, cover: hit.cover })
        } catch {
          // Spotify frenado o sin conexión: se reintenta más tarde
        }
        if (current().length >= minNeeded * 2) ready()
      }
    }
    loading = Promise.all(Array.from({ length: AT_ONCE }, worker))
      .then(() => {
        writeJson(FILE, Object.fromEntries(found))
        console.log(`Carátulas: ${current().length} de ${FAMOUS_ALBUMS.length} álbumes con portada`)
      })
      .catch((err) => console.error('No se pudieron guardar las carátulas:', err))
      .finally(() => {
        loading = null
        ready()
      })
    if (current().length < minNeeded) await enough
  } else if (loading && current().length < minNeeded) {
    await loading
  }
  return current()
}
