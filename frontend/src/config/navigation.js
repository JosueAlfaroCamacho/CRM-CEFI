// Configuración centralizada de navegación — CEFI Smart Closer
// Alineada con la Matriz de Roles (HU-14) y la división de 4 integrantes.

export const navigation = [
  {
    id: 'dashboard',
    label: 'Panel Principal',
    icon: 'fa-gauge-high',
    href: '/index.html',
    roles: ['asesor', 'administrativo', 'direccion', 'administrador'],
    owner: 'Román'
  },
  {
    id: 'whatsapp-inbox',
    label: 'Inbox WhatsApp',
    icon: 'fa-whatsapp',
    href: '/pages/inteligencia/whatsapp-inbox.html',
    roles: ['asesor', 'administrativo', 'direccion', 'administrador'],
    owner: 'Román'
  },
  { divider: true, label: 'Captación y Matrícula' },
  {
    id: 'prospectos-lista',
    label: 'Prospectos (Leads)',
    icon: 'fa-address-book',
    href: '/pages/prospectos/lista.html',
    roles: ['asesor', 'administrativo', 'administrador'],
    owner: 'Josué'
  },
  {
    id: 'prospectos-expediente',
    label: 'Seguimiento y Estados',
    icon: 'fa-route',
    href: '/pages/prospectos/expediente.html',
    roles: ['asesor', 'administrativo', 'administrador'],
    owner: 'Josué'
  },
  {
    id: 'prospectos-duplicados',
    label: 'Depuración Duplicados',
    icon: 'fa-clone',
    href: '/pages/prospectos/duplicados.html',
    roles: ['administrador'],
    owner: 'Josué'
  },

  {
    id: 'prospectos-conversion',
    label: 'Conversión de Prospectos',
    icon: 'fa-chart-line',
    href: '/pages/prospectos/conversion.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Josué'
  },

  {
    id: 'prospectos-conversion',
    label: 'Conversión de Prospectos',
    icon: 'fa-chart-line',
    href: '/pages/prospectos/conversion.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Josué'
  },

  {
    id: 'matricula-registro',
    label: 'Matrícula Oficial',
    icon: 'fa-user-graduate',
    href: '/pages/matricula/registro.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Josué'
  },
  { divider: true, label: 'Estudiantes e IMAS' },
  {
    id: 'imas-proformas',
    label: 'Proformas IMAS',
    icon: 'fa-file-invoice-dollar',
    href: '/pages/imas/proformas.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Diego'
  },
  {
    id: 'imas-beneficiarios',
    label: 'Beneficiarios IMAS',
    icon: 'fa-hand-holding-heart',
    href: '/pages/imas/beneficiarios.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Diego'
  },
  {
    id: 'estudiantes-talleres',
    label: 'Talleres por Programa',
    icon: 'fa-chalkboard-user',
    href: '/pages/estudiantes/talleres.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Diego'
  },
  {
    id: 'estudiantes-carnes',
    label: 'Carnés de Estudiante',
    icon: 'fa-id-card',
    href: '/pages/estudiantes/carnes.html',
    roles: ['administrativo', 'administrador'],
    owner: 'Diego'
  },
  {
    id: 'estudiantes-permanencia',
    label: 'Deserciones y Riesgo',
    icon: 'fa-heart-pulse',
    href: '/pages/estudiantes/permanencia.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Diego'
  },
  { divider: true, label: 'Inteligencia y Dirección' },
  {
    id: 'smart-closer',
    label: 'Smart Closer',
    icon: 'fa-wand-magic-sparkles',
    href: '/pages/inteligencia/smart-closer.html',
    roles: ['asesor', 'administrador'],
    owner: 'Román'
  },
  {
    id: 'config-prioridad',
    label: 'Pesos y Umbrales',
    icon: 'fa-sliders',
    href: '/pages/inteligencia/configuracion-prioridad.html',
    roles: ['administrador'],
    owner: 'Román'
  },
  {
    id: 'reportes',
    label: 'Reportería Gerencial',
    icon: 'fa-chart-column',
    href: '/pages/reportes/index.html',
    roles: ['administrativo', 'direccion', 'administrador'],
    owner: 'Román'
  },
  {
    id: 'mapa',
    label: 'Analítica Geoespacial',
    icon: 'fa-map-location-dot',
    href: '/pages/inteligencia/mapa.html',
    roles: ['asesor', 'direccion', 'administrador'],
    owner: 'Román'
  },
  { divider: true, label: 'Control y Seguridad' },
  {
    id: 'alertas-pendientes',
    label: 'Panel de Alertas',
    icon: 'fa-bell',
    href: '/pages/alertas/pendientes.html',
    roles: ['asesor', 'administrativo', 'administrador'],
    owner: 'Kevin'
  },
  {
    id: 'motor-alertas',
    label: 'Motor de Alertas',
    icon: 'fa-gears',
    href: '/pages/admin/motor-alertas.html',
    roles: ['administrador'],
    owner: 'Kevin'
  },
  {
    id: 'admin-usuarios',
    label: 'Usuarios y Roles',
    icon: 'fa-users-gear',
    href: '/pages/admin/usuarios.html',
    roles: ['administrador'],
    owner: 'Kevin'
  },
  {
    id: 'admin-auditoria',
    label: 'Bitácora de Auditoría',
    icon: 'fa-shield-halved',
    href: '/pages/admin/auditoria.html',
    roles: ['direccion', 'administrador'],
    owner: 'Kevin'
  }
];
