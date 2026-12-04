/**
 * Historial de versiones visible para el usuario al pulsar la burbuja de versión.
 * Cada entrada debe redactarse con lenguaje claro orientado al usuario final.
 *
 * Tipos de cambio admitidos:
 * - "feat": Nueva funcionalidad
 * - "fix": Corrección de errores
 * - "improvement": Mejora visual o de rendimiento
 */
export const CHANGELOG = [
  {
    version: 'v3.1.0',
    date: '2026-12-04',
    title: 'Importación de Cardmarket y mejoras de interfaz',
    changes: [
      {
        type: 'feat',
        text: 'Importación masiva de cartas desde archivos CSV exportados de Cardmarket.'
      },
      {
        type: 'improvement',
        text: 'Botón de "Cerrar sesión" actualizado en toda la barra superior y menú móvil, con altura uniforme en todos los botones.'
      },
      {
        type: 'feat',
        text: 'Historial de cambios interactivo al pulsar sobre la burbuja de versión.'
      }
    ]
  },
  {
    version: 'v3.0.2',
    date: '2026-12-04',
    title: 'Escaparate público, detalles de carta e icono PWA',
    changes: [
      {
        type: 'feat',
        text: 'Vista de detalle de carta ampliada y mejoras en el escaparate público de venta.'
      },
      {
        type: 'improvement',
        text: 'Icono de aplicación instalada (PWA) actualizado con fondo transparente.'
      },
      {
        type: 'fix',
        text: 'Corregidos los mazos de prueba en el modo invitado.'
      }
    ]
  },
  {
    version: 'v3.0.1',
    date: '2026-12-03',
    title: 'Instalación de app, WhatsApp y filtros',
    changes: [
      {
        type: 'feat',
        text: 'Opción para instalar RiftBard como aplicación en el dispositivo directamente desde el tutorial.'
      },
      {
        type: 'feat',
        text: 'Los enlaces de WhatsApp ahora incluyen automáticamente la información del usuario.'
      },
      {
        type: 'fix',
        text: 'Añadidas las expansiones Origins y Proving Grounds a los filtros de búsqueda.'
      }
    ]
  }
];
