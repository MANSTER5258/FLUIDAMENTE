
function esPortalAlumno() {
    return sessionStorage.getItem('tipo_portal') === 'alumno' && Boolean(sessionStorage.getItem('codigo_alumno_activo'));
}

// Llama una función del alumno mandando su código secreto.
// Las que guardan algo solo se usan si esPortalAlumno(); la familia solo consulta.
async function rpcAlumno(nombre, parametros = {}) {
    const codigo = sessionStorage.getItem('codigo_alumno_activo');
    if (!codigo || !['alumno', 'padre'].includes(sessionStorage.getItem('tipo_portal'))) {
        return { data: null, error: { message: 'Sin sesión de alumno' } };
    }
    return _supabase.rpc(nombre, { p_codigo: codigo, ...parametros });
}

// Perfil + racha + lecturas del alumno activo (para el alumno o para su familia)
async function obtenerDatosAlumno() {
    const respuesta = await rpcAlumno('alumno_datos');
    if (respuesta.error) {
        console.error('[Datos del alumno]', respuesta.error);
        return null;
    }
    return respuesta.data || null;
}
