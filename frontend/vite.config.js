import { defineConfig } from 'vite';
import { resolve } from 'path';
import handlebars from 'vite-plugin-handlebars';

// Vite 8 resolves configs natively, where rootDir is unavailable.
const rootDir = import.meta.dirname;

export default defineConfig({
  root: 'src',
  base: './',
  publicDir: '../public',

  plugins: [
    handlebars({
      partialDirectory: resolve(rootDir, 'src/partials'),
      helpers: {
        json: (context) => JSON.stringify(context),
        eq: (a, b) => a === b,
        ne: (a, b) => a !== b,
        lt: (a, b) => a < b,
        gt: (a, b) => a > b,
        lte: (a, b) => a <= b,
        gte: (a, b) => a >= b
      },
      context: () => ({
        title: 'CEFI Smart Closer',
        version: '0.1.0',
        year: new Date().getFullYear(),
        isDev: process.env.NODE_ENV === 'development'
      })
    })
  ],

  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        // Panel Principal (Román - M10)
        main: resolve(rootDir, 'src/index.html'),

        // Autenticación (Kevin - M14)
        login: resolve(rootDir, 'src/pages/auth/login.html'),
        'forgot-password': resolve(rootDir, 'src/pages/auth/forgot-password.html'),

        // Bloque Josué: Captación, Estados, Duplicados y Matrícula (M01, M02, M09, M16, M17)
        'prospectos-lista': resolve(rootDir, 'src/pages/prospectos/lista.html'),
        'prospectos-expediente': resolve(rootDir, 'src/pages/prospectos/expediente.html'),
        'prospectos-duplicados': resolve(rootDir, 'src/pages/prospectos/duplicados.html'),
        'matricula-registro': resolve(rootDir, 'src/pages/matricula/registro.html'),

        // Bloque Diego: IMAS, Talleres, Carnés y Permanencia (M03, M05, M06, M07, M08, M15)
        'imas-proformas': resolve(rootDir, 'src/pages/imas/proformas.html'),
        'imas-beneficiarios': resolve(rootDir, 'src/pages/imas/beneficiarios.html'),
        'estudiantes-talleres': resolve(rootDir, 'src/pages/estudiantes/talleres.html'),
        'estudiantes-carnes': resolve(rootDir, 'src/pages/estudiantes/carnes.html'),
        'estudiantes-permanencia': resolve(rootDir, 'src/pages/estudiantes/permanencia.html'),

        // Bloque Román: Inteligencia y Reportería (M10, M12, M13, M20)
        'smart-closer': resolve(rootDir, 'src/pages/inteligencia/smart-closer.html'),
        'whatsapp-inbox': resolve(rootDir, 'src/pages/inteligencia/whatsapp-inbox.html'),
        'configuracion-prioridad': resolve(rootDir, 'src/pages/inteligencia/configuracion-prioridad.html'),
        'analitica-mapa': resolve(rootDir, 'src/pages/inteligencia/mapa.html'),
        reportes: resolve(rootDir, 'src/pages/reportes/index.html'),

        // Bloque Kevin: Alertas, Motor de Alertas, Usuarios y Auditoría (M04, M11, M14, M18, M19)
        'alertas-pendientes': resolve(rootDir, 'src/pages/alertas/pendientes.html'),
        'motor-alertas': resolve(rootDir, 'src/pages/admin/motor-alertas.html'),
        'admin-usuarios': resolve(rootDir, 'src/pages/admin/usuarios.html'),
        'admin-auditoria': resolve(rootDir, 'src/pages/admin/auditoria.html'),

        // Misceláneo
        404: resolve(rootDir, 'src/pages/misc/404.html')
      },
      output: {
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name.endsWith('.css')) {
            return 'assets/css/[name]-[hash][extname]';
          }
          if (/\.(gif|jpe?g|png|svg|webp|ico)$/.test(assetInfo.name)) {
            return 'assets/images/[name]-[hash][extname]';
          }
          if (/\.(woff2?|eot|ttf|otf)$/.test(assetInfo.name)) {
            return 'assets/fonts/[name]-[hash][extname]';
          }
          return 'assets/[name]-[hash][extname]';
        }
      }
    },
    sourcemap: false
  },

  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `@use "@/scss/variables" as *;`,
        silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function']
      }
    }
  },

  server: {
    port: 3000,
    hot: true,
    open: true
  },

  resolve: {
    alias: {
      '@': resolve(rootDir, 'src'),
      '@scss': resolve(rootDir, 'src/scss'),
      '@js': resolve(rootDir, 'src/js'),
      '@assets': resolve(rootDir, 'src/assets'),
      '@models': resolve(rootDir, 'src/js/models'),
      '@views': resolve(rootDir, 'src/js/views'),
      '@controllers': resolve(rootDir, 'src/js/controllers'),
      '@components': resolve(rootDir, 'src/js/views/components'),
      '@utils': resolve(rootDir, 'src/js/utils'),
      '@core': resolve(rootDir, 'src/js/core')
    }
  }
});
