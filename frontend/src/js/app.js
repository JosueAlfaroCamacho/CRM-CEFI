// CEFI Smart Closer — Aplicación Principal Frontend

import * as bootstrap from 'bootstrap';
import { logger } from './utils/logger.js';
import { initSidebar } from './views/components/sidebar.js';
import { initTooltips } from './views/components/tooltips.js';
import { initPopovers } from './views/components/popovers.js';
import { initFormValidation } from './views/components/form-validation.js';
import { initAllDataTables } from './views/components/datatables.js';
import { ensureAuthenticated, initRoleSession } from './core/roles.js';

// Exponer Bootstrap globalmente para compatibilidad con vistas del equipo
window.bootstrap = bootstrap;

// Redirigir al login antes de mostrar el CRM si no hay sesión activa
if (document.readyState !== 'loading') {
  ensureAuthenticated();
}

document.addEventListener('DOMContentLoaded', () => {
  if (!ensureAuthenticated()) {
    return;
  }

  initRoleSession();
  initTooltips();
  initPopovers();
  initSidebar();
  initFormValidation();
  initAllDataTables();

  // Inicializar dropdowns de Bootstrap
  document.querySelectorAll('[data-bs-toggle="dropdown"]').forEach((dropdown) => {
    new bootstrap.Dropdown(dropdown);
  });

  // Buscador global del header (redirige al listado de prospectos con término)
  const searchForm = document.getElementById('globalSearchForm');
  const searchInput = document.getElementById('globalSearchInput');
  if (searchForm && searchInput) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const term = searchInput.value.trim();
      if (!term) return;
      const target = document.querySelector('a[href*="prospectos/lista.html"]');
      const baseHref = target ? target.getAttribute('href') : '/pages/prospectos/lista.html';
      window.location.href = `${baseHref}?q=${encodeURIComponent(term)}`;
    });
  }

  logger.info('CEFI Smart Closer inicializado correctamente');
});
