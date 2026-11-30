# CEFI Smart Closer — CRM

Aplicación web CRM para el **Centro de Enseñanza y Formación Integral (CEFI)**.

**Stack (Escenario 2):** Node.js 24 LTS + Express 5 + MongoDB 8.0 | **Frontend:** Vite + Bootstrap 5

## Estructura

* `frontend/` — Interfaz web (Vite + Bootstrap 5 + SCSS)
* `backend/` — API REST (Node.js + Express 5 + MongoDB)

## Inicio rápido (Frontend)

**Requisitos:** Node.js 24 LTS y GitHub Desktop.

```bash

cd C:\Cefi-Smart-Closer\CRM-CEFI\frontend
npm install   # Solo la primera vez o cuando cambie package.json
npm run dev   # Abre en http://localhost:3000
```

## Flujo de ramas (Git)

* `main`: versión estable (no trabajar directo aquí).
* `dev`: rama principal de integración.
* `feat/<modulo>` o `fix/<cambio>`: crear siempre desde `dev` y subir cambios mediante Pull Request hacia `dev`.
