// Control de acceso y sesión demo — Matriz de Roles CEFI (HU-14-02)
// Mientras se conecta el backend Express 5 + JWT, permite cambiar de rol para probar cada vista.

const SESSION_KEY = 'cefi_crm_active_role';
const AUTH_SESSION_KEY = 'cefi_crm_authenticated';

export const DEMO_USERS = {
  asesor: {
    role: 'asesor',
    roleLabel: 'Asesor de matrícula',
    name: 'María Fernanda Solís',
    initials: 'MS',
    email: 'asesor@ceficr.com'
  },
  administrativo: {
    role: 'administrativo',
    roleLabel: 'Personal administrativo',
    name: 'Ángel Ramírez Díaz',
    initials: 'AR',
    email: 'registro@ceficr.com'
  },
  direccion: {
    role: 'direccion',
    roleLabel: 'Dirección',
    name: 'José Medrano Molina',
    initials: 'JM',
    email: 'direccion@ceficr.com'
  },
  administrador: {
    role: 'administrador',
    roleLabel: 'Administrador',
    name: 'Román Elizondo Calderón',
    initials: 'RE',
    email: 'admin@ceficr.com'
  }
};

export function getActiveRole() {
  const saved = localStorage.getItem(SESSION_KEY);
  return saved && DEMO_USERS[saved] ? saved : 'administrador';
}

export function setActiveRole(role) {
  if (!DEMO_USERS[role]) return;
  localStorage.setItem(SESSION_KEY, role);
}

export function getActiveUser() {
  return DEMO_USERS[getActiveRole()];
}

export function hasAccess(allowedRolesAttr, role = getActiveRole()) {
  if (!allowedRolesAttr) return true;
  const allowed = allowedRolesAttr
    .split(',')
    .map((r) => r.trim())
    .filter(Boolean);
  return allowed.includes(role);
}

export function applyRolePermissions() {
  const user = getActiveUser();
  const { role } = user;

  // Actualizar datos visibles del header
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  setText('headerUserInitials', user.initials);
  setText('headerUserName', user.name);
  setText('headerUserRoleLabel', user.roleLabel);
  setText('dropdownUserName', user.name);
  setText('dropdownUserEmail', user.email);
  setText('dropdownUserRole', user.roleLabel);

  const switcher = document.getElementById('roleSwitcher');
  if (switcher && switcher.value !== role) {
    switcher.value = role;
  }

  // Filtrar elementos del sidebar y header con atributo data-roles
  document.querySelectorAll('[data-roles]').forEach((el) => {
    const allowed = hasAccess(el.getAttribute('data-roles'), role);
    el.classList.toggle('d-none', !allowed);
  });

  // Ocultar divisores del sidebar si todas las opciones de esa sección quedaron ocultas
  const sidebarNav = document.getElementById('cefiSidebarNav');
  if (sidebarNav) {
    const children = Array.from(sidebarNav.children);
    children.forEach((child, idx) => {
      if (!child.classList.contains('nav-divider')) return;
      let hasVisibleItem = false;
      for (let i = idx + 1; i < children.length; i += 1) {
        if (children[i].classList.contains('nav-divider')) break;
        if (!children[i].classList.contains('d-none')) {
          hasVisibleItem = true;
          break;
        }
      }
      child.classList.toggle('d-none', !hasVisibleItem);
    });
  }

  // Validar acceso a la página actual (HU-14-02 escenario 4)
  const mainContent = document.getElementById('main-content');
  if (mainContent && mainContent.hasAttribute('data-page-roles')) {
    const pageAllowed = hasAccess(mainContent.getAttribute('data-page-roles'), role);
    let deniedBanner = document.getElementById('cefiAccessDeniedBanner');

    if (!pageAllowed) {
      Array.from(mainContent.children).forEach((child) => {
        if (child.id !== 'cefiAccessDeniedBanner') {
          child.classList.add('d-none');
        }
      });

      if (!deniedBanner) {
        deniedBanner = document.createElement('div');
        deniedBanner.id = 'cefiAccessDeniedBanner';
        deniedBanner.className = 'card cefi-access-denied p-4 my-4';
        deniedBanner.innerHTML = `
          <div class="d-flex align-items-start gap-3">
            <div class="text-danger fs-2"><i class="fas fa-ban"></i></div>
            <div>
              <h4 class="font-display text-danger mb-1">Acceso restringido por rol (HU-14-02)</h4>
              <p class="mb-2">No cuenta con autorización para realizar esta acción con el rol actual (<strong>${user.roleLabel}</strong>).</p>
              <p class="text-muted small mb-3">Puedes cambiar el rol de prueba desde el selector superior derecho o regresar al Panel Principal.</p>
              <a href="/index.html" class="btn btn-primary btn-sm"><i class="fas fa-home me-1"></i>Volver al Panel Principal</a>
            </div>
          </div>
        `;
        mainContent.prepend(deniedBanner);
      } else {
        deniedBanner.classList.remove('d-none');
      }
    } else {
      Array.from(mainContent.children).forEach((child) => {
        if (child.id !== 'cefiAccessDeniedBanner') {
          child.classList.remove('d-none');
        }
      });
      if (deniedBanner) deniedBanner.classList.add('d-none');
    }
  }
}

export function isAuthenticated() {
  return sessionStorage.getItem(AUTH_SESSION_KEY) === '1';
}

export function markAuthSession() {
  sessionStorage.setItem(AUTH_SESSION_KEY, '1');
}

export function clearAuthSession() {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}

function isAuthPage() {
  return /\/pages\/auth\/(login|forgot-password)\.html$/i.test(window.location.pathname);
}

export function ensureAuthenticated() {
  if (isAuthPage() || isAuthenticated()) {
    return true;
  }

  document.documentElement.style.visibility = 'hidden';
  const logoutLink = document.getElementById('headerLogoutBtn');
  const loginUrl = logoutLink ? logoutLink.getAttribute('href') : '/pages/auth/login.html';
  window.location.replace(loginUrl || '/pages/auth/login.html');
  return false;
}

export function initRoleSession() {
  if (!ensureAuthenticated()) {
    return;
  }

  applyRolePermissions();

  const switcher = document.getElementById('roleSwitcher');
  if (switcher) {
    switcher.addEventListener('change', (e) => {
      setActiveRole(e.target.value);
      applyRolePermissions();
    });
  }

  const logoutBtn = document.getElementById('headerLogoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      clearAuthSession();
    });
  }
}
