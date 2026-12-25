/**
 * CONFIGURACIÓN EDITABLE DE LA PRE-INVITACIÓN
 * Modifica aquí el nombre, las palabras, la fecha y la URL del servidor.
 */
window.INVITACION_CONFIG = {
  // Datos principales de la quinceañera y el evento
  etiquetaSuperior: 'Pre-Invitación · A Poco del Gran Dia',
  tituloPrincipal: 'Mis XV Años',
  nombreQuinceanera: 'Kerstyn Caomi',
  palabrasPrincipales:
    'Hay momentos en la vida que se vuelven inolvidables cuando se comparten con las personas que más queremos. Con inmensa alegría e ilusión, quiero darte un adelanto de una noche mágica que estamos preparando con mucho cariño para celebrar mis quince años.',
  palabrasSecundarias:
    'Muy pronto recibirás la invitación oficial con todos los detalles. Por ahora, te pedimos completar esta breve encuesta para ir reservando tu lugar y el de tus acompañantes.',
  firma: 'Con mucho cariño, Mirlen Espejo y Gavy Cosme',

  // Datos referenciales (puedes cambiarlos cuando los tengas definidos)
  fechaTexto: '19 de enero del 2027',
  lugarTexto: 'Por confirmar',
  horaTexto: 'Por confirmar',

  // URL del backend cuando publiques el frontend en GitHub Pages.
  // Ejemplo cuando lo subas a Render o Railway:
  // backendUrl: 'https://tu-invitacion-xv.onrender.com'
  // Mientras esté vacío '', si abres desde localhost usará tu servidor local automáticamente.
  backendUrl: 'https://pre-invitacion-xv.onrender.com',

  // Aviso importante que aparece al entrar al enlace
  avisoTitulo: 'IMPORTANTE',
  avisoMensaje:
    'Por favor, lea y rellene la encuesta que tiene la siguiente pre-invitación dentro de las 24 horas siguientes. De esta manera nos ayudarás a organizarnos bien y que su experiencia sea la mejor. Gracias.',

  // Código de país por defecto en el campo de WhatsApp
  codigoPaisPorDefecto: '+51',
};

/**
 * Resuelve la URL base del API.
 */
window.getApiBaseUrl = function getApiBaseUrl() {
  const configured = (window.INVITACION_CONFIG.backendUrl || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  const host = window.location.hostname;
  // En GitHub Pages (solo archivos estáticos) sin backendUrl configurado, usar modo vista previa
  if (host.endsWith('github.io')) {
    return null;
  }

  // En localhost o cuando el frontend se sirve junto con Node.js (ej. Render / Railway), usar mismo origen
  return '';
};
