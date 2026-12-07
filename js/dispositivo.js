// Elementos físicos del dispositivo: cámara (con alternativa de archivo), vibración y compartir (C11).

// Traduce el error de getUserMedia a un caso que la interfaz sabe explicar.
export function clasificarErrorCamara(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denegado';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'sin-camara';
    case 'NotReadableError':
    case 'AbortError':
      return 'ocupada';
    case 'NoSoportado':
      return 'no-soportado';
    default:
      return 'otro';
  }
}

export const MENSAJES_CAMARA = {
  denegado: 'No diste permiso para usar la cámara. Puedes elegir una foto de tu galería.',
  'sin-camara': 'No encontramos una cámara en este dispositivo. Puedes elegir una foto de tu galería.',
  ocupada: 'Otra app está usando la cámara. Ciérrala o elige una foto de tu galería.',
  'no-soportado': 'Este navegador no permite usar la cámara desde la web. Puedes elegir una foto de tu galería.',
  otro: 'No se pudo abrir la cámara. Puedes elegir una foto de tu galería.',
};

export async function abrirCamara(video) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error('getUserMedia no disponible'), { name: 'NoSoportado' });
  }
  const flujo = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 } },
    audio: false,
  });
  video.srcObject = flujo;
  await video.play();
  return () => flujo.getTracks().forEach((pista) => pista.stop());
}

export function capturarFoto(video, anchoMax = 1200) {
  const escala = Math.min(1, anchoMax / video.videoWidth);
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(video.videoWidth * escala);
  lienzo.height = Math.round(video.videoHeight * escala);
  lienzo.getContext('2d').drawImage(video, 0, 0, lienzo.width, lienzo.height);
  return new Promise((resolver, rechazar) =>
    lienzo.toBlob((blob) => (blob ? resolver(blob) : rechazar(new Error('No se pudo capturar'))), 'image/jpeg', 0.82));
}

export function vibrar(patron = 60) {
  return Boolean(navigator.vibrate?.(patron));
}

// Comparte con la hoja nativa; si no existe, copia el enlace. Devuelve 'compartido' | 'copiado' | 'cancelado' | 'sin-soporte'.
export async function compartir({ titulo, texto, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return 'compartido';
    } catch (error) {
      if (error.name === 'AbortError') return 'cancelado';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return 'copiado';
  } catch {
    return 'sin-soporte';
  }
}
