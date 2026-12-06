// Genera supabase/seed.sql a partir de datos/circuitos_barrios.json.
// Uso: npm run seed:generar
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { validarCatalogo, type Catalogo } from '../src/dominio/catalogo.ts'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const origen = join(raiz, 'datos/circuitos_barrios.json')
const destino = join(raiz, 'supabase/seed.sql')

const lit = (s: string) => `'${s.replace(/'/g, "''")}'`
const json = (v: unknown) => `${lit(JSON.stringify(v))}::jsonb`

const datos = JSON.parse(readFileSync(origen, 'utf8')) as Catalogo
const errores = validarCatalogo(datos)
if (errores.length) {
  console.error('El catálogo tiene errores:\n- ' + errores.join('\n- '))
  process.exit(1)
}

const lineas: string[] = [
  '-- GENERADO por scripts/generar_seed.ts desde datos/circuitos_barrios.json. No editar a mano.',
  '-- Coordenadas en fracciones (0..1) del plano recortado: x a la derecha, y hacia abajo.',
  '',
  'insert into public.circuitos (numero, color, centro_fx, centro_fy, poligonos) values',
  datos.circuitos
    .map(c => `  (${c.numero}, ${lit(c.color)}, ${c.centro[0]}, ${c.centro[1]}, ${json(c.poligonos)})`)
    .join(',\n') + ';',
  '',
  'insert into public.barrios (numero, nombre, circuito, etiquetas) values',
  datos.circuitos
    .flatMap(c => c.barrios.map(b => `  (${lit(b.numero)}, ${lit(b.nombre)}, ${c.numero}, ${json(b.etiquetas)})`))
    .join(',\n') + ';',
  '',
]

writeFileSync(destino, lineas.join('\n'))
const nb = datos.circuitos.reduce((n, c) => n + c.barrios.length, 0)
console.log(`seed.sql: ${datos.circuitos.length} circuitos, ${nb} barrios`)
