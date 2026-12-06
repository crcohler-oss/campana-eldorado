/** Nombre del responsable: el de su perfil si tiene cuenta, o el escrito a mano. */
export const textoResponsable = (r: { responsable: string | null; responsable_nombre: string | null }, equipo: Map<string, string>) =>
  (r.responsable && equipo.get(r.responsable)) || r.responsable_nombre || ''
