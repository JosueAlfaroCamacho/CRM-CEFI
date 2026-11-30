# CEFI Smart Closer — CRM

Aplicación web CRM para el **Centro de Enseñanza y Formación Integral Parauniversitario (CEFI)**.  
Stack (Escenario 2): **Node.js 24 LTS + Express 5 + MongoDB 8.0** | Frontend: **Vite + Bootstrap 5 + SCSS**.

## Estructura del repositorio
- `frontend/` — Interfaz web limpia con identidad visual CEFI y páginas base por módulo.
- `backend/` — API REST (Node.js 24 + Express 5 + MongoDB 8.0).

## Inicio rápido (Frontend)
Requisitos: **Node.js 24 LTS** y **GitHub Desktop**.

```bash

cd C:\Cefi-Smart-Closer\CRM-CEFI\frontend
npm install   # Solo la primera vez o cuando cambie package.json
npm run dev   # Abre en http://localhost:3000
```

## Flujo de ramas (Git — DN01 §5)
- `main`: versión estable desplegada en Vercel (no trabajar directo aquí).
- `dev`: rama principal de integración.
- `feat/<modulo>` o `fix/<cambio>`: crear siempre desde `dev` y subir cambios mediante Pull Request hacia `dev`.

## División de carpetas del Frontend (cero conflictos)
| Integrante | Módulos asignados | Carpetas exclusivas |
|---|---|---|
| **Román Elizondo** | Fase 0 (Base/Tema) · M10 Reportería · M12 Smart Closer · M13 Priorización · M20 Mapa | `src/partials/`, `src/scss/`, `src/pages/reportes/`, `src/pages/inteligencia/`, `src/js/pages/reportes/` |
| **Josué Alfaro** | M01 Prospectos · M16 Duplicados · M02/M17 Seguimiento y Estados · M09 Matrícula | `src/pages/prospectos/`, `src/pages/matricula/`, `src/js/pages/prospectos/` |
| **Diego Quirós** | M03/M08 IMAS · M05 Talleres · M07 Carnés · M06/M15 Deserciones y Riesgo | `src/pages/imas/`, `src/pages/estudiantes/`, `src/js/pages/estudiantes/` |
| **Kevin Salas** | M14 Login/Usuarios/Roles · M04 Alertas · M11/M18 Motor y 2do Plano · M19 Auditoría | `src/pages/auth/`, `src/pages/alertas/`, `src/pages/admin/`, `src/js/pages/admin/` |

> **Nota de seguridad (IN02 §5.14):** No subir archivos `.env`, contraseñas ni datos reales de estudiantes o prospectos de CEFI. Usar siempre datos ficticios para pruebas.
