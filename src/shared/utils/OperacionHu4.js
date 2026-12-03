// localStorage no tiene transacciones. Conservamos los valores anteriores para
// restaurarlos si una de las escrituras falla, y notificamos al finalizar.
export function operarHu4(claves, operacion) {
  const anteriores = {}
  try {
    claves.forEach((clave) => { anteriores[clave] = localStorage.getItem(clave) })
  } catch {
    return { ok: false, motivo: 'No se pudo leer el almacenamiento del navegador.' }
  }
  let resultado
  try {
    resultado = operacion()
    if (!resultado.ok) throw new Error(resultado.motivo)
  } catch (error) {
    try {
      claves.forEach((clave) => {
        if (anteriores[clave] === null) localStorage.removeItem(clave)
        else localStorage.setItem(clave, anteriores[clave])
      })
      resultado = { ok: false, motivo: error.message || 'No se pudo guardar la operación.' }
    } catch {
      resultado = { ok: false, motivo: 'Falló la escritura y no se pudo restaurar el almacenamiento. No continúes; revisa los datos del navegador.' }
    }
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('datos-actualizados'))
  return resultado
}

export function leerListaHu4(clave) {
  const lista = JSON.parse(localStorage.getItem(clave) ?? '[]')
  if (!Array.isArray(lista)) throw new Error(`El registro de ${clave} no es válido.`)
  return lista
}
