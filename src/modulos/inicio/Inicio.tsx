import { Tarjeta, Titulo } from '../../componentes/ui'
import { NOMBRE_ROL, textoCircuitos } from '../../dominio/roles'
import { usePerfil } from '../../lib/sesion'

export default function Inicio() {
  const perfil = usePerfil()
  return (
    <>
      <Titulo bajada={`${NOMBRE_ROL[perfil.rol]} · ${textoCircuitos(perfil)}`}>Hola, {perfil.nombre}</Titulo>
      <Tarjeta>
        <p className="text-slate-600">
          Acá van a ir el mapa, los referentes, la agenda, los reclamos y el tablero semanal. Se van sumando etapa
          por etapa.
        </p>
      </Tarjeta>
    </>
  )
}
