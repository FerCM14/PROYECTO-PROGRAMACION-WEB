// Fotos de equipos: el API solo guarda URLs http(s) o rutas del propio sitio ("/imagenes/...").
// No se admiten archivos ni imágenes base64 (data:), igual que valida el backend.

// Ilustraciones que existen en /public/imagenes (archivos del propio front, no datos del sistema).
const ILUSTRACIONES = ['robotica', 'medicion', 'audiovisual', 'computo', 'redes', 'fisica']
export const MAX_LARGO_URL = 2048

// Ilustración por categoría (siempre existe en /public/imagenes).
export function imagenCategoria(categoria) {
  return `/imagenes/${ILUSTRACIONES.includes(categoria) ? categoria : 'medicion'}.svg`
}

// Valida una dirección de imagen. Devuelve { ok: true, valor } o { ok: false, error }.
export function validarUrlImagen(texto) {
  const valor = String(texto ?? '').trim()
  if (!valor) return { ok: false, error: 'Ingresa la dirección de la imagen.' }
  if (valor.length > MAX_LARGO_URL) return { ok: false, error: `La dirección no puede superar ${MAX_LARGO_URL} caracteres.` }
  if (/^data:/i.test(valor)) return { ok: false, error: 'No se admiten imágenes incrustadas (base64). Usa una URL o una ruta.' }
  if (/\s/.test(valor)) return { ok: false, error: 'La dirección no puede tener espacios.' }

  // Ruta del propio sitio: "/imagenes/equipos/foto.jpg" (no "//otro-sitio.com").
  if (/^\/(?!\/)/.test(valor)) return { ok: true, valor }

  if (!/^https?:\/\//i.test(valor)) {
    return { ok: false, error: 'Usa una URL que empiece con http:// o https://, o una ruta que empiece con /.' }
  }
  try {
    const url = new URL(valor)
    if (!url.hostname) throw new Error('sin host')
    return { ok: true, valor }
  } catch {
    return { ok: false, error: 'La URL no es válida. Revisa la dirección.' }
  }
}

export const esUrlImagenValida = (texto) => validarUrlImagen(texto).ok

// Primera foto válida del equipo; si no hay, su imagen principal; si no, la ilustración de su categoría.
export function imagenEquipo(producto) {
  const fotos = Array.isArray(producto?.fotos) ? producto.fotos : []
  return fotos.find(esUrlImagenValida) ||
    (esUrlImagenValida(producto?.imagen) ? producto.imagen.trim() : '') ||
    imagenCategoria(producto?.categoria)
}

// onError de <img>: si la foto no carga (URL rota o caída), muestra la ilustración de la categoría una sola vez.
export function usarRespaldoImagen(evento, categoria) {
  const img = evento.currentTarget
  const respaldo = imagenCategoria(categoria)
  if (img.dataset.respaldo === '1') return
  img.dataset.respaldo = '1'
  img.src = respaldo
}
