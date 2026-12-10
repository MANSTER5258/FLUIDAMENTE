const ESTANDARES_LECTURA = {
    1: [14, 34, 59],
    2: [34, 59, 84],
    3: [59, 84, 99],
    4: [84, 99, 114],
    5: [99, 114, 124],
    6: [114, 124, 134]
};

const NIVELES_FLUIDEZ = {
    apoyo:    { texto: 'Requiere apoyo',        clase: 'fluidez-apoyo',    icono: '🔴' },
    acerca:   { texto: 'Se acerca al estándar', clase: 'fluidez-acerca',   icono: '🟡' },
    estandar: { texto: 'Estándar',              clase: 'fluidez-estandar', icono: '🟢' },
    avanzado: { texto: 'Avanzado',              clase: 'fluidez-avanzado', icono: '🔵' }
};

const SEGUNDOS_PARA_EVALUAR = 60;   // como la prueba de la SEP: un minuto de lectura
const SEGUNDOS_MINIMOS = 20;        // con menos lectura el resultado es solo "preliminar"

function gradoValido(grado) {
    const numero = Number(grado);
    return Number.isInteger(numero) && numero >= 1 && numero <= 6 ? numero : null;
}

function textoGrado(grado) {
    const g = gradoValido(grado);
    return g ? `${g}° grado` : 'Sin grado';
}

// PPM a partir de las lecturas más recientes (juntando al menos un minuto)
function calcularPpmReferencia(sesiones) {
    const lista = (Array.isArray(sesiones) ? sesiones : [])
        .filter(s => s && Number(s.ppm) >= 0)
        .sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0));
    const medidas = lista.filter(s => Number(s.segundos) > 0 && Number(s.palabras) >= 0);

    if (medidas.length) {
        let palabras = 0, segundos = 0, lecturas = 0;
        for (const s of medidas) {
            palabras += Number(s.palabras);
            segundos += Number(s.segundos);
            lecturas++;
            if (segundos >= SEGUNDOS_PARA_EVALUAR) break;
        }
        return {
            ppm: Math.round(palabras / segundos * 60),
            segundos: Math.round(segundos),
            lecturas,
            preliminar: segundos < SEGUNDOS_MINIMOS
        };
    }
    // Lecturas viejas que solo guardaron las PPM: promedio de las últimas 5
    const viejas = lista.filter(s => Number(s.ppm) > 0).slice(0, 5);
    if (!viejas.length) return null;
    return {
        ppm: Math.round(viejas.reduce((suma, s) => suma + Number(s.ppm), 0) / viejas.length),
        segundos: 0,
        lecturas: viejas.length,
        preliminar: true
    };
}

function clasificarFluidez(ppm, grado) {
    const g = gradoValido(grado);
    if (!g || ppm == null) return null;
    const [apoyo, acerca, estandar] = ESTANDARES_LECTURA[g];
    const clave = ppm <= apoyo ? 'apoyo' : ppm <= acerca ? 'acerca' : ppm <= estandar ? 'estandar' : 'avanzado';
    return {
        clave,
        ...NIVELES_FLUIDEZ[clave],
        meta: acerca + 1,   // PPM desde donde empieza el nivel estándar
        rangoEstandar: `${acerca + 1} a ${estandar} PPM`
    };
}

// Todo junto, listo para mostrar
function evaluarFluidez(sesiones, grado) {
    const medida = calcularPpmReferencia(sesiones);
    if (!medida) return { medida: null, nivel: null };
    return { medida, nivel: clasificarFluidez(medida.ppm, grado) };
}

// Etiqueta de color (para la tabla del maestro y el panel de la familia)
function etiquetaFluidezHTML(nivel, preliminar = false) {
    if (!nivel) return '';
    return `<span class="etiqueta-fluidez ${nivel.clase}" title="${preliminar ? 'Resultado preliminar: aún lee poco tiempo' : ''}">${nivel.icono} ${escaparHTML(nivel.texto)}${preliminar ? ' *' : ''}</span>`;
}
