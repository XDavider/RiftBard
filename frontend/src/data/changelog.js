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
    version: 'v3.4.0',
    date: '2026-12-18',
    title: 'Expansión Legacy, filtros automáticos y selector deslizante de coste',
    changes: [
      {
        type: 'feat',
        text: 'Añadidas las cartas de la expansión Legacy y otras expansiones y promociones que faltaban en el catálogo.'
      },
      {
        type: 'feat',
        text: 'Los filtros de Expansión, Tipo de Carta, Rareza y Dominio ahora se actualizan automáticamente con cada sincronización para incluir cualquier novedad al instante.'
      },
      {
        type: 'improvement',
        text: 'Nuevo control deslizante para el Coste de Energía que permite recorrer desde All hasta el coste máximo existente en el catálogo.'
      },
      {
        type: 'fix',
        text: 'Corregida la sincronización para que cartas distintas que comparten código promocional (como OPP-051) coexistan sin sobrescribirse entre sí.'
      }
    ]
  },
  {
    version: 'v3.3.0',
    date: '2026-12-11',
    title: 'Velocidad, seguridad reforzada y navegación instantánea',
    changes: [
      {
        type: 'improvement',
        text: 'Carga inicial casi un 45% más ligera y logo optimizado para abrir RiftBard y los escaparates públicos mucho más rápido.'
      },
      {
        type: 'improvement',
        text: 'Cambiar entre Cartas, Mazos y Comunidad ahora es instantáneo sin volver a recargar tus datos cada vez.'
      },
      {
        type: 'improvement',
        text: 'Edición de colección, ventas y lista de deseos mucho más fluida y con menos consumo de red al sumar o restar varias copias seguidas.'
      },
      {
        type: 'improvement',
        text: 'Escaparates públicos de venta más rápidos cuando se comparten en grupos, reflejando tus cambios en cuestión de segundos.'
      },
      {
        type: 'fix',
        text: 'Corregido un fallo al pulsar sobre cartas en los carruseles de destacadas y lista de deseos.'
      },
      {
        type: 'fix',
        text: 'Aislamiento reforzado al cambiar de cuenta en el mismo navegador para evitar mezclar configuraciones de venta entre usuarios.'
      }
    ]
  },
  {
    version: 'v3.2.2',
    date: '2026-12-10',
    title: 'Menú móvil deslizable, perfil siempre visible y modal de miembros',
    changes: [
      {
        type: 'improvement',
        text: 'El menú de opciones en móvil ahora se puede arrastrar hacia abajo para cerrarlo de forma fluida.'
      },
      {
        type: 'feat',
        text: 'En Comunidad, tu perfil ahora aparece siempre visible arriba en modo lectura, con el botón Editar perfil para modificarlo cuando quieras y diseño adaptado a móvil.'
      },
      {
        type: 'feat',
        text: 'La pestaña Miembros se abre por defecto al entrar en Comunidad y pulsar en cualquier miembro abre un modal con su perfil completo, notas de entrega y botón de Discord.'
      },
      {
        type: 'feat',
        text: 'Los nuevos usuarios reciben automáticamente una leyenda aleatoria como foto de perfil al crear su cuenta.'
      }
    ]
  },
  {
    version: 'v3.2.1',
    date: '2026-12-10',
    title: 'Mejoras visuales en móvil, modo oscuro y vista previa social',
    changes: [
      {
        type: 'fix',
        text: 'Vista previa de imagen OpenGraph al compartir enlaces de venta desde WhatsApp móvil optimizada con caché CDN compartida y JPEG baseline.'
      },
      {
        type: 'improvement',
        text: 'Cabecera de la página pública de venta más limpia en móvil: se eliminan los botones redundantes de Volver y Cesta superior para evitar que la información se apelotone.'
      },
      {
        type: 'improvement',
        text: 'Listado de Mazos en móvil adaptado a 2 columnas compactas y legibles en lugar de tarjetas a pantalla completa.'
      },
      {
        type: 'fix',
        text: 'Barra inferior del sistema en móvil y selectores/buscador del menú de sincronización corregidos para respetar correctamente el modo oscuro.'
      }
    ]
  },
  {
    version: 'v3.2.0',
    date: '2026-12-09',
    title: 'Avatares de Leyenda, comunidad automática y vista previa social',
    changes: [
      {
        type: 'feat',
        text: 'Foto de perfil personalizable en Mi Perfil eligiendo entre las Leyendas únicas de Riftbound, centrada en su rostro y visible en Comunidad y en tu escaparate.'
      },
      {
        type: 'feat',
        text: 'Al compartir tu enlace de venta por WhatsApp o redes sociales, la imagen de vista previa muestra tu Leyenda con el logo de RiftBard en la esquina.'
      },
      {
        type: 'feat',
        text: 'Los nuevos usuarios registrados se unen automáticamente a la comunidad Riftbound A Coruña.'
      },
      {
        type: 'improvement',
        text: 'En el escaparate público de venta, los enlaces del proyecto RiftBard se muestran junto al logo principal, separados del Discord del vendedor.'
      }
    ]
  },
  {
    version: 'v3.1.1',
    date: '2026-12-04',
    title: 'Mejoras de navegación, Venta y Comunidad',
    changes: [
      {
        type: 'improvement',
        text: 'Botón de versión visible en Cartas, Mazos y Comunidad, con indicador animado cuando hay novedades sin leer.'
      },
      {
        type: 'improvement',
        text: 'Botones compactos de solo icono para Añadir y Sync en escritorio, y accesos a Notas de parche e Importar Cardmarket en el menú móvil.'
      },
      {
        type: 'improvement',
        text: 'Pestaña de Venta renovada: botón "Vista previa", Importar Cardmarket en azul y limpieza de opciones.'
      },
      {
        type: 'improvement',
        text: 'Comunidad: pestañas separadas para Miembros y Mi Perfil, y Rastreador de Cartas en cuadrícula de 3 columnas con solo imágenes.'
      }
    ]
  },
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
