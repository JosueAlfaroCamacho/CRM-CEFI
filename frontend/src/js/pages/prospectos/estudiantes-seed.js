// Datos ficticios de estudiantes matriculados (solo frontend, sin backend).
// e_seed_01 está vinculada a p_seed_03 (prospecto en estado "Matriculado").

const dias = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();
const soloFecha = (n) => dias(n).slice(0, 10);

const est = (id, nombre, identificacion, telefono, correo, programaId, grupoId, diasAtras, extra = {}) => ({
    id,
    prospectoId: null,
    nombre,
    identificacion,
    telefono,
    correo,
    programaId,
    grupoId,
    fechaMatricula: soloFecha(diasAtras),
    carne: { vigente: true, requiereRegenerar: false, emitidoEn: dias(diasAtras - 1) },
    creadoEn: dias(diasAtras),
    creadoPor: 'Ángel Ramírez Díaz',
    ...extra
});

export const ESTUDIANTES_SEED = [
    est('e_seed_01', 'Daniela Castro Pérez', '1-1456-0789', '8300-4417', 'daniela.castro@example.com', 'veterinaria', 'veterinaria-g1', 3, { prospectoId: 'p_seed_03' }),
    est('e_seed_02', 'Jimena Solano Rojas', '2-0801-0234', '8123-4455', 'jimena.solano@example.com', 'preescolar', 'preescolar-g1', 40),
    est('e_seed_03', 'Kevin Brenes Mora', '1-1602-0911', '7012-3344', 'kevin.brenes@example.com', 'preescolar', 'preescolar-g2', 38),
    est('e_seed_04', 'Paola Chaves Vega', '3-0455-0677', '6055-8890', 'paola.chaves@example.com', 'asistente-dental', 'asistente-dental-g1', 30),
    est('e_seed_05', 'Andrés Fallas Ureña', '1-1388-0120', '8899-0021', 'andres.fallas@example.com', 'asistente-dental', 'asistente-dental-g2', 28, {
        carne: { vigente: false, requiereRegenerar: true, emitidoEn: dias(27) }
    }),
    est('e_seed_06', 'Rebeca Montero Cruz', '4-0210-0558', '8744-1209', 'rebeca.montero@example.com', 'red-cuido', 'red-cuido-g1', 22),
    est('e_seed_07', 'Marco Villalobos Díaz', '1-1710-0345', '7099-5521', 'marco.villalobos@example.com', 'pecuaria', 'pecuaria-g1', 15)
];

// Respuestas simuladas del formulario de matrícula de CEFI (HU-09-03).
// Incluye casos completos, incompleto, grupo inválido y estudiante ya registrado.
export const RESPUESTAS_FORM_SEED = [
    {
        respuestaId: 'form_001',
        datos: { nombre: 'Sofía Ramírez Arce', identificacion: '1-1800-0123', telefono: '8455-7712', correo: 'sofia.ramirez@example.com', programaId: 'preescolar', grupoId: 'preescolar-g1', fechaMatricula: soloFecha(1) }
    },
    {
        respuestaId: 'form_002',
        datos: { nombre: 'Mauricio Leiva Campos', identificacion: '2-0733-0456', telefono: '7188-9034', correo: 'mauricio.leiva@example.com', programaId: 'asistente-dental', grupoId: 'asistente-dental-g1', fechaMatricula: soloFecha(1) }
    },
    {
        respuestaId: 'form_003',
        datos: { nombre: 'Lucía Herrera Mena', identificacion: '', telefono: '6011-2288', correo: '', programaId: 'veterinaria', grupoId: 'veterinaria-g2', fechaMatricula: soloFecha(1) }
    },
    {
        respuestaId: 'form_004',
        datos: { nombre: 'Jimena Solano Rojas', identificacion: '2-0801-0234', telefono: '8123-4455', correo: 'jimena.solano@example.com', programaId: 'preescolar', grupoId: 'preescolar-g1', fechaMatricula: soloFecha(1) }
    },
    {
        respuestaId: 'form_005',
        datos: { nombre: 'Tomás Alvarado Pérez', identificacion: '1-1905-0678', telefono: '8566-0043', correo: '', programaId: 'pecuaria', grupoId: 'preescolar-g1', fechaMatricula: soloFecha(1) }
    }
];