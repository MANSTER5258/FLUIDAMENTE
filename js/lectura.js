// Alumno y familia entran con el código secreto del alumno. 
async function loginCodigo(tipo = 'alumno') {
    const esFamilia = tipo === 'padre';
    const campo = document.getElementById(esFamilia ? 'input-codigo-padre' : 'input-codigo-alumno');
    const boton = document.querySelector(esFamilia ? '#form-padre button' : '#form-alumno button');
    const codigo = normalizarCodigo(campo.value);
    if (!campo.value.trim()) return mostrarAlerta(esFamilia ? 'Escribe el código de tu hijo o hija.' : 'Escribe tu código para entrar.', 'error');
    const errorCodigo = validarCodigo(codigo);
    if (errorCodigo) return mostrarAlerta(errorCodigo, 'error');

    if (boton) boton.disabled = true;
    try {
        const { data, error } = await _supabase.rpc('alumno_entrar', { p_codigo: codigo });
        if (error) return mostrarAlerta('No pudimos conectarnos. Revisa tu internet e intenta de nuevo.', 'error');
        if (!data?.ok) {
            return mostrarAlerta(data?.motivo === 'espera'
                ? 'Hubo muchos intentos con códigos equivocados. Espera 10 minutos e intenta de nuevo.'
                : 'No encontramos ese código. Revisa que esté bien escrito (ej. FLU-7KQ2M).', 'error');
        }
        const alumno = data.alumno;
        sessionStorage.clear();
        sessionStorage.setItem('id_alumno_activo', alumno.id_usuario);
        sessionStorage.setItem('codigo_alumno_activo', codigo);
        sessionStorage.setItem('nombre_alumno_activo', alumno.nombre);
        sessionStorage.setItem('tipo_portal', esFamilia ? 'padre' : 'alumno');
        sessionStorage.setItem('frecuencia_base', alumno.frecuencia_voz || 0);
        if (alumno.grado) sessionStorage.setItem('grado_alumno', alumno.grado);
        ajustarLecturasAlGrado(alumno.grado);
        ajustarPalabrasAlGrado(alumno.grado);
        campo.value = '';

        if (esFamilia) {
            await cargarPanelFamiliar(alumno);
            return cambiarPantalla('pantalla-familiar');
        }
        const primerNombre = String(alumno.nombre || '').trim().split(/\s+/)[0];
        document.getElementById('saludo-alumno').innerText = `¡Hola, ${primerNombre}! 👋`;
        await cargarRachaVisual(alumno);
        actualizarRangoAlumno(await obtenerProgresoAlumno());
        document.getElementById('portal-alumno-contenido').classList.remove('oculta');
        document.getElementById('portal-padre-contenido').classList.add('oculta');
        cambiarPantalla('pantalla-familiar');
    } finally {
        if (boton) boton.disabled = false;
    }
}

async function cargarPanelFamiliar(alumno) {
    const alumnoPanel = document.getElementById('portal-alumno-contenido');
    const padrePanel = document.getElementById('portal-padre-contenido');
    alumnoPanel.classList.add('oculta');
    padrePanel.classList.remove('oculta');

    const progreso = {
        facil: alumno.progreso_facil || 0, medio: alumno.progreso_medio || 0, avanzado: alumno.progreso_avanzado || 0,
        lecturas_facil: alumno.lecturas_facil || 0, lecturas_medio: alumno.lecturas_medio || 0, lecturas_avanzado: alumno.lecturas_avanzado || 0
    };
    const racha = alumno.racha || null;
    const sesiones = Array.isArray(alumno.sesiones) ? alumno.sesiones : [];

    const dias = racha
        ? calcularRachaVisual(parseInt(racha.dias_consecutivos), racha.ultima_lectura)
        : 0;
    document.getElementById('racha-dias').innerText = `${dias} día${dias !== 1 ? 's' : ''}`;
    const nombreCompleto = String(alumno.nombre || '').trim();
    const primerNombre = nombreCompleto.split(/\s+/)[0] || 'tu hijo';
    document.getElementById('nombre-hijo-familia').innerText = `¡Hola, familia de ${primerNombre}! 👋`;
    const datosGrupo = [
        alumno.grado ? textoGrado(alumno.grado) : '',
        alumno.grupo && alumno.grupo !== 'General' ? `Grupo ${alumno.grupo}` : '',
        alumno.escuela && alumno.escuela !== 'Escuela No Asignada' ? alumno.escuela : ''
    ].filter(Boolean).join(' · ');
    document.getElementById('subtitulo-hijo-familia').innerText =
        `Así va ${nombreCompleto || primerNombre}${datosGrupo ? ` · ${datosGrupo}` : ''}`;
    document.getElementById('codigo-hijo-familia').innerText = alumno.codigo_acceso ? `Código: ${alumno.codigo_acceso}` : '';
    document.getElementById('padre-racha').innerText = `${dias} día${dias !== 1 ? 's' : ''} seguido${dias !== 1 ? 's' : ''}`;
    pintarSemanaRacha(document.getElementById('semana-racha-padre'), dias, racha?.ultima_lectura);
    document.getElementById('padre-ultima-actividad').innerText = mensajeRacha(dias, racha?.ultima_lectura, true);

    const [metaBosque, metaPradera, metaMontana] = configuracionLecturas.map(item => item.frases);
    const [metaPalabras1, metaPalabras2] = configuracionNivelesPalabras.map(item => item.meta);
    const metaPalabrasTotal = configuracionNivelesPalabras.reduce((total, item) => total + item.meta, 0);
    const rangoTres = (progreso.medio || 0) >= metaPalabras2 ||
        (progreso.lecturas_medio || 0) >= metaPradera ||
        (progreso.avanzado || 0) > 0 ||
        (progreso.lecturas_avanzado || 0) > 0;
    const rangoDos = (progreso.facil || 0) >= metaPalabras1 ||
        (progreso.lecturas_facil || 0) >= metaBosque ||
        (progreso.medio || 0) > 0 ||
        (progreso.lecturas_medio || 0) > 0;
    const rango = rangoTres ? 'Avanzado' : rangoDos ? 'Intermedio' : 'Principiante';
    document.getElementById('rango-texto').innerText = rango;
    document.getElementById('padre-rango').innerText = rango;
    // Si la tabla no guarda fecha de registro, la línea simplemente no se muestra.
    const fechaRegistro = formatearFechaFamiliar(obtenerFechaCreacion(alumno));
    document.getElementById('padre-fecha-registro').innerText = fechaRegistro ? `Desde el ${fechaRegistro}` : '';

    const lecturaFacil = Math.min(metaBosque, progreso.lecturas_facil || 0);
    const lecturaMedio = Math.min(metaPradera, progreso.lecturas_medio || 0);
    const lecturaAvanzado = Math.min(metaMontana, progreso.lecturas_avanzado || 0);
    const totalLectura = lecturaFacil + lecturaMedio + lecturaAvanzado;
    const palabrasTotal = configuracionNivelesPalabras.reduce((total, item) =>
        total + Math.min(item.meta, progreso[item.nivel] || 0), 0);
    const nivelesPalabras = Math.floor(palabrasTotal / 5);

    document.getElementById('padre-frases-completadas').innerText = `${totalLectura} frase${totalLectura !== 1 ? 's' : ''} leída${totalLectura !== 1 ? 's' : ''}`;
    document.getElementById('padre-niveles-palabras').innerText = `${nivelesPalabras} nivel${nivelesPalabras !== 1 ? 'es' : ''} superado${nivelesPalabras !== 1 ? 's' : ''}`;
    document.getElementById('padre-lectura-facil').innerText = `${lecturaFacil} / ${metaBosque}`;
    document.getElementById('padre-lectura-medio').innerText = `${lecturaMedio} / ${metaPradera}`;
    document.getElementById('padre-lectura-avanzado').innerText = `${lecturaAvanzado} / ${metaMontana}`;
    document.getElementById('padre-progreso-palabras').innerText = `${palabrasTotal} / ${metaPalabrasTotal}`;
    document.getElementById('padre-barra-lectura-facil').style.width = `${lecturaFacil / metaBosque * 100}%`;
    document.getElementById('padre-barra-lectura-medio').style.width = `${lecturaMedio / metaPradera * 100}%`;
    document.getElementById('padre-barra-lectura-avanzado').style.width = `${lecturaAvanzado / metaMontana * 100}%`;
    document.getElementById('padre-barra-palabras').style.width = `${Math.min(100, palabrasTotal / metaPalabrasTotal * 100)}%`;

    const sesionesAlumno = sesiones || [];
    const fluidez = evaluarFluidez(sesionesAlumno, alumno.grado);
    document.getElementById('padre-promedio-ppm').innerText = fluidez.medida
        ? `Velocidad: ${fluidez.medida.ppm} PPM`
        : 'Aún sin lecturas';
    pintarFluidezFamiliar(fluidez, alumno.grado, primerNombre);

    const historial = document.getElementById('padre-historial-lecturas');
    const tieneFechas = sesionesAlumno.some(sesion => obtenerFechaCreacion(sesion));
    // Sin fecha guardada se respeta el orden en que llegaron (el más reciente al final).
    const sesionesOrdenadas = (tieneFechas
        ? [...sesionesAlumno].sort((a, b) =>
            new Date(obtenerFechaCreacion(b) || 0) - new Date(obtenerFechaCreacion(a) || 0))
        : [...sesionesAlumno].reverse()
    ).slice(0, 8);
    if (!sesionesOrdenadas.length) {
        historial.innerHTML = '<div class="estado-familiar-vacio">Aún no hay lecturas. ¡Anímale a leer hoy! 📖</div>';
    } else {
        historial.innerHTML = sesionesOrdenadas.map((sesion, indice) => {
            const ppm = Number(sesion.ppm || 0);
            const fecha = formatearFechaFamiliar(obtenerFechaCreacion(sesion), true);
            return `
            <article class="historial-familiar-item">
                <span class="historial-familiar-numero">${String(indice + 1).padStart(2, '0')}</span>
                <div><strong>${ppm} PPM</strong>${fecha ? `<small>${fecha}</small>` : ''}</div>
                <span class="historial-familiar-estado">${ppm >= 100 ? '⭐ Excelente' : ppm >= 50 ? 'Muy bien' : 'Practicando'}</span>
            </article>`;
        }).join('');
    }

    const diccionario = alumno.palabras_dificiles && typeof alumno.palabras_dificiles === 'object'
        ? alumno.palabras_dificiles
        : {};
    const dificultadesOrdenadas = Object.entries(diccionario)
        .filter(([, cantidad]) => Number(cantidad) >= 2)
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 12);
    document.getElementById('padre-dificultades-cantidad').innerText = dificultadesOrdenadas.length
        ? `${dificultadesOrdenadas.length} palabra${dificultadesOrdenadas.length !== 1 ? 's' : ''} por practicar`
        : 'Sin palabras difíciles';
    const dificultadesHTML = document.getElementById('padre-palabras-dificiles');
    if (!dificultadesOrdenadas.length) {
        dificultadesHTML.innerHTML = '<div class="estado-familiar-vacio">No hay palabras pendientes. ¡Excelente trabajo! 🌟</div>';
    } else {
        dificultadesHTML.innerHTML = dificultadesOrdenadas.map(([palabra, cantidad]) => `
            <article class="dificultad-familiar-item">
                <span>📖</span><strong>${escaparHTML(palabra)}</strong><small>le costó ${Number(cantidad) || 0} ve${Number(cantidad) !== 1 ? 'ces' : 'z'}</small>
            </article>
        `).join('');
    }
}

// Tarjeta de velocidad lectora para la familia (tabla de la SEP por grado)
function pintarFluidezFamiliar({ medida, nivel }, grado, nombre) {
    const caja = document.getElementById('padre-fluidez');
    if (!caja) return;
    const g = gradoValido(grado);
    const consejos = {
        apoyo: `${nombre} necesita apoyo para leer con más fluidez. Lean juntos 10 minutos al día en voz alta y platiquen con su maestro.`,
        acerca: `${nombre} va por buen camino y está cerca de lo esperado. Practicar un poco cada día hará la diferencia.`,
        estandar: `${nombre} lee a la velocidad esperada para su grado. ¡Sigan practicando para mantenerlo!`,
        avanzado: `${nombre} lee más rápido de lo esperado para su grado. ¡Excelente trabajo!`
    };
    const escala = g ? (() => {
        const [apoyo, acerca, estandar] = ESTANDARES_LECTURA[g];
        return [
            ['apoyo', `Menos de ${apoyo + 1}`], ['acerca', `${apoyo + 1} a ${acerca}`],
            ['estandar', `${acerca + 1} a ${estandar}`], ['avanzado', `Más de ${estandar}`]
        ].map(([clave, rango]) => `
            <li class="${NIVELES_FLUIDEZ[clave].clase}${nivel && nivel.clave === clave ? ' actual' : ''}">
                <strong>${NIVELES_FLUIDEZ[clave].texto}</strong><span>${rango} PPM</span>
            </li>`).join('');
    })() : '';

    caja.innerHTML = `
        <div class="panel-familiar-titulo"><h3>Velocidad lectora</h3><span>${escaparHTML(textoGrado(g))}</span></div>
        ${!medida ? `<p class="fluidez-texto">Cuando ${escaparHTML(nombre)} lea en el módulo de Lectura, aquí verás cuántas palabras lee por minuto.</p>`
        : `<div class="fluidez-resumen">
               <div class="fluidez-ppm"><strong>${medida.ppm}</strong><span>palabras por minuto</span></div>
               <div>${nivel ? etiquetaFluidezHTML(nivel, medida.preliminar) : ''}
                    <p class="fluidez-texto">${nivel ? escaparHTML(consejos[nivel.clave])
                        : 'Para comparar con lo esperado, el maestro debe registrar el grado escolar.'}</p></div>
           </div>`}
        ${escala ? `<ul class="fluidez-escala">${escala}</ul>` : ''}
        <p class="fluidez-nota">Referencia: estándares de velocidad lectora de la SEP. ${!medida ? '' : medida.segundos > 0
            ? `Calculado con ${medida.lecturas === 1 ? 'su última lectura' : `sus últimas ${medida.lecturas} lecturas`} (${medida.segundos} segundos leyendo en total), como la prueba de un minuto de la SEP. Cada lectura del historial muestra su propia velocidad.`
            : `Promedio de sus últimas ${medida.lecturas} lecturas.`}${medida && medida.preliminar ? ' (* aún con pocas lecturas)' : ''}</p>`;
}

// Devuelve "" cuando no hay fecha, para ocultar la línea en lugar de mostrar "no disponible".
function formatearFechaFamiliar(fecha, incluirHora = false) {
    if (!fecha) return '';
    const texto = String(fecha);
    const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(texto);
    const valor = fechaLocalDesdeTexto(texto);
    if (!valor) return '';
    const fechaFormato = soloFecha ? new Date(`${texto}T12:00:00Z`) : valor;
    const opcionesZona = soloFecha ? { timeZone: 'UTC' } : {};
    const dia = describirDia(texto);
    const relativo = dia === 'hoy' || dia === 'ayer';
    if (incluirHora && !soloFecha) {
        const hora = new Intl.DateTimeFormat('es-MX', {
            hour: 'numeric',
            minute: '2-digit',
            ...opcionesZona
        }).format(fechaFormato);
        return relativo
            ? `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${hora}`
            : `${new Intl.DateTimeFormat('es-MX', {
                day: 'numeric',
                month: 'long',
                ...opcionesZona
            }).format(fechaFormato)}, ${hora}`;
    }
    return new Intl.DateTimeFormat('es-MX', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        ...opcionesZona
    }).format(fechaFormato);
}

        let finalizandoLectura = false; // evita evaluar dos veces la misma frase
        let resolverFinReconocimientoVoz = null;
        const NIVELES_POR_MUNDO_LECTURA = 10;
        const columnasZigzagLectura = [2, 4, 6, 5, 3, 1, 2, 4, 6, 4];
        let zonaMapaLecturaActual = null;
        let vistaMundosLectura = true;
        let mundoSeleccionadoLectura = 0;
        let nivelAnteriorAjoloteLectura = null;
        let mundoAnteriorAjoloteLectura = null;
        let animacionAjoloteLectura = null;

        const zonasLectura = {
            facil: 'Bosque de lectura',
            medio: 'Pradera de lectura',
            avanzado: 'Montaña de lectura'
        };

        const temasLectura = {
            facil: { icono: '🌲', iconos: ['🌲', '🍄', '🦊', '🌳', '🦋', '🐿️'], decoraciones: [['🌳', '🍄', '🌿'], ['🌲', '🌼', '🪵'], ['🌳', '🦋', '🍃'], ['🌿', '🐿️', '🍄']], clase: 'bosque' },
            medio: { icono: '🌼', iconos: ['🌼', '🌷', '🐝', '🌻', '🦋', '🌺'], decoraciones: [['🌷', '🐝', '🌿'], ['🌼', '🦋', '🍃'], ['🌻', '🐝', '🌱'], ['🌺', '🌿', '🌼']], clase: 'pradera' },
            avanzado: { icono: '🏔️', iconos: ['🏔️', '🗻', '❄️', '🦅', '⛰️', '🧊'], decoraciones: [['🪨', '🦅', '❄️'], ['🏔️', '🧊', '🌨️'], ['🪨', '❄️', '🦅'], ['🗻', '🌨️', '🪨']], clase: 'montana' }
        };

        const insigniasLectura = [
            { nombre: 'Lectora curiosa', icono: '🌱' }, { nombre: 'Abejita lectora', icono: '🐝' },
            { nombre: 'Flor de frases', icono: '🌼' }, { nombre: 'Exploradora del bosque', icono: '🐿️' },
            { nombre: 'Mariposa lectora', icono: '🦋' }, { nombre: 'Guardián del camino', icono: '🧭' },
            { nombre: 'Árbol de sabiduría', icono: '🌳' }, { nombre: 'Tesoro de lectura', icono: '💎' },
            { nombre: 'Estrella brillante', icono: '⭐' }, { nombre: 'Gran lectora', icono: '🏅' }
        ];

        async function actualizarInterfazNivelesLectura() {
            const progreso = await obtenerProgresoAlumno();
            const contenedor = document.getElementById('ruta-niveles-lectura');
            const selector = document.getElementById('selector-mundos-lectura');
            const progresoFacil = Math.min(configuracionLecturas[0].frases, progreso.lecturas_facil || 0);
            const progresoMedio = Math.min(configuracionLecturas[1].frases, progreso.lecturas_medio || 0);
            const progresoAvanzado = Math.min(configuracionLecturas[2].frases, progreso.lecturas_avanzado || 0);
            const totalCompletado = progresoFacil + progresoMedio + progresoAvanzado;
            const totalLecturas = configuracionLecturas.reduce((suma, item) => suma + item.frases, 0);
            document.getElementById('resumen-progreso-lectura').innerText = `${totalCompletado} de ${totalLecturas} lecturas`;
            document.getElementById('barra-progreso-lectura').style.width = `${Math.round((totalCompletado / totalLecturas) * 100)}%`;
            contenedor.innerHTML = '';
            selector.innerHTML = '';

            let indiceGlobal = 0;
            let nivelActivo = 'avanzado';
            configuracionLecturas.forEach((configuracion, indice) => {
                const progresoAnterior = indice === 0 ? configuracion.frases : progreso[`lecturas_${configuracionLecturas[indice - 1].nivel}`] || 0;
                if (indice === 0 || progresoAnterior >= configuracionLecturas[indice - 1].frases) {
                    if ((progreso[`lecturas_${configuracion.nivel}`] || 0) < configuracion.frases && nivelActivo === 'avanzado') nivelActivo = configuracion.nivel;
                }
            });
            if (!zonaMapaLecturaActual) zonaMapaLecturaActual = nivelActivo;

            renderizarSelectorMundosLectura(progreso);

            if (!vistaMundosLectura) {
                const configuracion = configuracionLecturas.find(item => item.nivel === zonaMapaLecturaActual);
                const indiceZona = configuracionLecturas.indexOf(configuracion);
                indiceGlobal = configuracionLecturas.slice(0, indiceZona).reduce((total, item) => total + item.cantidad, 0);
                const progresoZona = Math.min(configuracion.frases, progreso[`lecturas_${configuracion.nivel}`] || 0);
                const circuloDisponible = Math.floor(progresoZona / 5);
                const totalMundos = Math.ceil(configuracion.cantidad / NIVELES_POR_MUNDO_LECTURA);
                mundoSeleccionadoLectura = Math.min(mundoSeleccionadoLectura, circuloDisponible < configuracion.cantidad ? Math.floor(circuloDisponible / 10) : totalMundos - 1);
                const inicioMundo = mundoSeleccionadoLectura * NIVELES_POR_MUNDO_LECTURA;
                const finMundo = Math.min(configuracion.cantidad, inicioMundo + NIVELES_POR_MUNDO_LECTURA);
                const seccion = document.createElement('section');
                seccion.className = `lectura-capitulo palabras-capitulo`;
                seccion.dataset.nivel = configuracion.nivel;
                seccion.innerHTML = `
                    <div class="ruta-capitulo lectura-ruta-cabecera">
                        <div>
                            <span class="ruta-capitulo-etiqueta">ZONA · ${configuracion.nombre.toUpperCase()}</span>
                            <h3>${zonasLectura[configuracion.nivel]}</h3>
                        </div>
                        <span class="palabras-capitulo-resumen">
                            <span class="ruta-capitulo-progreso">${circuloDisponible} / ${configuracion.cantidad} círculos</span>
                            <button class="palabras-volver-selector" type="button" onclick="volverSelectorMundosLectura()">← Volver a las islas</button>
                        </span>
                    </div>
                    <div class="palabras-mundo-resumen"><span class="palabras-mundo-etiqueta">🌿 MUNDO ${mundoSeleccionadoLectura + 1} DE ${totalMundos}</span><strong>Niveles ${indiceGlobal + inicioMundo + 1}–${indiceGlobal + finMundo}</strong></div>
                    <div class="ruta-capitulo-nodos lectura-mundo-nodos" data-mundo="${mundoSeleccionadoLectura}"></div>
                `;
                const nodos = seccion.querySelector('.lectura-mundo-nodos');
                for (let indice = inicioMundo; indice < finMundo; indice++) {
                    const global = indiceGlobal + indice;
                    const leccion = leccionesLectura[global];
                    const completado = indice < circuloDisponible;
                    const activo = !completado && indice === circuloDisponible && progresoZona < configuracion.frases;
                    const bloqueado = !completado && !activo;
                    const nodo = document.createElement('div');
                    nodo.className = 'nodo-contenedor nodo-leccion lectura-nodo palabras-nodo';
                    nodo.style.gridColumn = String(columnasZigzagLectura[indice - inicioMundo]);
                    nodo.style.gridRow = String(Math.floor((indice - inicioMundo) / 3) + 1);
                    nodo.innerHTML = `
                        <button class="nodo-nivel ${completado ? 'nodo-completado' : activo ? 'nodo-activo' : 'nodo-bloqueado'}"
                            ${activo || completado ? `onclick="iniciarModuloLecturaNivel('${configuracion.nivel}', ${global})"` : 'disabled'}
                            aria-label="${leccion.titulo}, ${completado ? 'completado, toca para repasar' : activo ? 'disponible' : 'bloqueado'}">
                            <span class="nodo-icono">${completado ? '⭐' : bloqueado ? '🔒' : global + 1}</span>
                        </button>
                        <span class="nodo-etiqueta">Nivel ${global + 1}</span>
                        <span class="nodo-detalle">${completado ? 'Repasar' : activo ? `${progresoZona % 5} de 5` : ''}</span>
                    `;
                    nodos.appendChild(nodo);
                }
                contenedor.appendChild(seccion);
                requestAnimationFrame(() => dibujarCaminoLectura(nodos));
            }

            selector.classList.toggle('oculta', !vistaMundosLectura);
            contenedor.classList.toggle('oculta', vistaMundosLectura);
            if (vistaMundosLectura) requestAnimationFrame(() => dibujarCaminoIslasLectura(selector.querySelector('.palabras-islas-grid')));
        }

        function renderizarSelectorMundosLectura(progreso) {
            const contenedor = document.getElementById('selector-mundos-lectura');
            const indiceSeleccionado = configuracionLecturas.findIndex(item => item.nivel === zonaMapaLecturaActual);
            const zonaDisponible = indiceSeleccionado <= 0 ||
                (progreso[`lecturas_${configuracionLecturas[indiceSeleccionado - 1].nivel}`] || 0) >= configuracionLecturas[indiceSeleccionado - 1].frases;
            if (!zonaDisponible) zonaMapaLecturaActual = 'facil';

            contenedor.innerHTML = `
                <div class="palabras-zonas-islas" aria-label="Regiones de lectura"></div>
                <div class="palabras-islas-seccion">
                    <div class="palabras-islas-titulo">
                        <div><h4>${zonasLectura[zonaMapaLecturaActual]}</h4></div>
                        <span class="palabras-islas-pista">Elige una isla 🏝️</span>
                    </div>
                    <div class="palabras-islas-grid" aria-label="Mundos de lectura"></div>
                </div>
            `;

            const zonas = contenedor.querySelector('.palabras-zonas-islas');
            const islas = contenedor.querySelector('.palabras-islas-grid');
            configuracionLecturas.forEach((configuracion, indice) => {
                const progresoZona = Math.min(configuracion.frases, progreso[`lecturas_${configuracion.nivel}`] || 0);
                const circulosCompletados = Math.floor(progresoZona / 5);
                const desbloqueada = indice === 0 ||
                    (progreso[`lecturas_${configuracionLecturas[indice - 1].nivel}`] || 0) >= configuracionLecturas[indice - 1].frases;
                const tema = temasLectura[configuracion.nivel];
                const botonZona = document.createElement('button');
                botonZona.type = 'button';
                botonZona.className = `palabras-zona-isla ${configuracion.nivel === zonaMapaLecturaActual ? 'palabras-zona-isla-activa' : ''} ${desbloqueada ? '' : 'palabras-zona-isla-bloqueada'}`;
                botonZona.disabled = !desbloqueada;
                botonZona.innerHTML = `
                    <span class="palabras-zona-isla-icono">${desbloqueada ? tema.icono : '☁️'}</span>
                    <span class="palabras-zona-isla-info"><strong>${zonasLectura[configuracion.nivel]}</strong><small>${desbloqueada ? `${circulosCompletados} de ${configuracion.cantidad} niveles` : 'Completa la región anterior'}</small></span>
                    <span class="palabras-zona-isla-estado">${desbloqueada ? (progresoZona >= configuracion.frases ? '✓' : '›') : '🔒'}</span>
                `;
                if (desbloqueada) botonZona.onclick = () => seleccionarZonaMundosLectura(configuracion.nivel);
                zonas.appendChild(botonZona);
            });

            const configuracion = configuracionLecturas.find(item => item.nivel === zonaMapaLecturaActual);
            const indiceZona = configuracionLecturas.indexOf(configuracion);
            const inicioZona = configuracionLecturas.slice(0, indiceZona).reduce((total, item) => total + item.cantidad, 0);
            const progresoZona = Math.min(configuracion.frases, progreso[`lecturas_${configuracion.nivel}`] || 0);
            const circuloDisponible = Math.floor(progresoZona / 5);
            const totalMundos = Math.ceil(configuracion.cantidad / NIVELES_POR_MUNDO_LECTURA);
            const mundoActual = Math.min(Math.floor(circuloDisponible / NIVELES_POR_MUNDO_LECTURA), totalMundos - 1);
            const ultimoVisible = Math.min(totalMundos - 1, mundoActual + 1);
            const desbloqueadaZona = indiceZona === 0 ||
                (progreso[`lecturas_${configuracionLecturas[indiceZona - 1].nivel}`] || 0) >= configuracionLecturas[indiceZona - 1].frases;

            for (let indiceMundo = 0; indiceMundo <= ultimoVisible; indiceMundo++) {
                const bloqueado = !desbloqueadaZona || indiceMundo > mundoActual;
                const completado = desbloqueadaZona && (indiceMundo < mundoActual || circuloDisponible >= (indiceMundo + 1) * 10);
                const insignia = insigniasLectura[indiceMundo % insigniasLectura.length];
                const tema = temasLectura[configuracion.nivel];
                const nivelInicial = inicioZona + indiceMundo * NIVELES_POR_MUNDO_LECTURA + 1;
                const nivelFinal = Math.min(inicioZona + configuracion.cantidad, nivelInicial + NIVELES_POR_MUNDO_LECTURA - 1);
                const nivelesMundo = Math.max(0, Math.min(10, circuloDisponible - indiceMundo * 10));
                const mostrarAjolote = !bloqueado && !completado;
                const isla = document.createElement('button');
                isla.type = 'button';
                isla.disabled = bloqueado;
                isla.className = `palabras-isla palabras-isla-${tema.clase} ${bloqueado ? 'palabras-isla-bloqueada' : completado ? 'palabras-isla-completada' : 'palabras-isla-actual'} ${mostrarAjolote ? 'palabras-isla-con-ajolote' : ''}`;
                isla.innerHTML = `
                    <span class="palabras-isla-arte" aria-hidden="true">
                        <span class="palabras-isla-nube">☁️</span>
                        ${tema.decoraciones[indiceMundo % tema.decoraciones.length].map((elemento, indice) => `<span class="palabras-isla-decoracion palabras-isla-decoracion-${indice + 1}">${elemento}</span>`).join('')}
                        ${mostrarAjolote ? '<img class="palabras-ajolote-isla" src="assets/ajolotito.png" alt="">' : `<span class="palabras-isla-icono">${bloqueado ? '🔒' : tema.iconos[indiceMundo % tema.iconos.length]}</span>`}
                        ${completado ? `<span class="palabras-isla-insignia">${insignia.icono}</span>` : ''}
                        <span class="palabras-isla-rocas"></span><span class="palabras-isla-plataforma"></span>
                    </span>
                    <strong>Mundo ${indiceMundo + 1}</strong><small>Niveles ${nivelInicial}–${nivelFinal}</small>
                    <span class="palabras-isla-estrellas">${Array.from({ length: 10 }, (_, indice) => `<span class="${indice < nivelesMundo ? 'palabras-isla-estrella-completa' : ''}">${indice < nivelesMundo ? '★' : '☆'}</span>`).join('')}</span>
                    <span class="palabras-isla-estado">${bloqueado ? '🔒 Termina el mundo anterior' : completado ? `🏅 ${insignia.nombre}` : `${nivelesMundo} de 10 · ¡Sigue!`}</span>
                `;
                if (!bloqueado) isla.onclick = () => abrirMundoLectura(configuracion.nivel, indiceMundo);
                islas.appendChild(isla);
            }
        }

        function seleccionarZonaMundosLectura(nivel) {
            zonaMapaLecturaActual = nivel;
            actualizarInterfazNivelesLectura();
        }

        function abrirMundoLectura(nivel, indiceMundo) {
            zonaMapaLecturaActual = nivel;
            mundoSeleccionadoLectura = indiceMundo;
            vistaMundosLectura = false;
            actualizarInterfazNivelesLectura();
        }

        function volverSelectorMundosLectura() {
            vistaMundosLectura = true;
            actualizarInterfazNivelesLectura();
        }

        function dibujarCaminoIslasLectura(contenedor) {
            if (!contenedor) return;
            contenedor.querySelector('.palabras-islas-camino-svg')?.remove();
            const islas = [...contenedor.querySelectorAll('.palabras-isla')];
            if (islas.length < 2) return;
            const limites = contenedor.getBoundingClientRect();
            const puntos = islas.map(isla => {
                const arte = isla.querySelector('.palabras-isla-arte').getBoundingClientRect();
                return { x: arte.left + arte.width / 2 - limites.left, y: arte.top + arte.height / 2 - limites.top };
            });
            const namespace = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(namespace, 'svg');
            svg.classList.add('palabras-islas-camino-svg');
            svg.setAttribute('viewBox', `0 0 ${limites.width} ${limites.height}`);
            const trazados = [];
            for (let indice = 1; indice < puntos.length; indice++) {
                const anterior = puntos[indice - 1];
                const actual = puntos[indice];
                const controlY = (anterior.y + actual.y) / 2;
                trazados.push(`M ${anterior.x} ${anterior.y} C ${anterior.x} ${controlY}, ${actual.x} ${controlY}, ${actual.x} ${actual.y}`);
            }
            [{className:'palabras-islas-camino-puente'}, {className:'palabras-islas-camino-marcas'}, {className:'palabras-islas-camino-puntos'}].forEach(estilo => {
                const camino = document.createElementNS(namespace, 'path');
                camino.setAttribute('d', trazados.join(' '));
                camino.setAttribute('class', estilo.className);
                svg.appendChild(camino);
            });
            contenedor.prepend(svg);
        }

        function dibujarCaminoLectura(contenedor) {
            const niveles = [...contenedor.querySelectorAll('.lectura-nodo .nodo-nivel')];
            if (!niveles.length) return;
            const limites = contenedor.getBoundingClientRect();
            contenedor.querySelector('.palabras-camino-svg')?.remove();
            const puntos = niveles.map(nivel => {
                const rect = nivel.getBoundingClientRect();
                return { x: rect.left + rect.width / 2 - limites.left, y: rect.top + rect.height / 2 - limites.top };
            });
            let trazado = `M ${puntos[0].x} ${puntos[0].y}`;
            for (let indice = 1; indice < puntos.length; indice++) {
                const anterior = puntos[indice - 1];
                const actual = puntos[indice];
                const curvatura = Math.min(45, Math.abs(actual.x - anterior.x) * 0.35);
                trazado += ` C ${anterior.x} ${anterior.y + curvatura}, ${actual.x} ${actual.y - curvatura}, ${actual.x} ${actual.y}`;
            }
            const namespace = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(namespace, 'svg');
            svg.classList.add('palabras-camino-svg');
            svg.setAttribute('viewBox', `0 0 ${limites.width} ${limites.height}`);
            [['#85643d',38,''], ['#f5d67f',30,''], ['#fff0bd',2,'2 12']].forEach(estilo => {
                const camino = document.createElementNS(namespace, 'path');
                camino.setAttribute('d', trazado);
                camino.setAttribute('fill', 'none');
                camino.setAttribute('stroke', estilo[0]);
                camino.setAttribute('stroke-width', estilo[1]);
                camino.setAttribute('stroke-linecap', 'round');
                if (estilo[2]) camino.setAttribute('stroke-dasharray', estilo[2]);
                svg.appendChild(camino);
            });
            contenedor.prepend(svg);

            const indiceActivo = niveles.findIndex(nivel => nivel.classList.contains('nodo-activo'));
            const indiceDestino = indiceActivo >= 0 ? indiceActivo : Math.max(0, niveles.findIndex(nivel => nivel.classList.contains('nodo-completado') === false));
            const nodoDestino = niveles[indiceDestino] || niveles[0];
            const rectDestino = nodoDestino.getBoundingClientRect();
            let ajolote = contenedor.querySelector('.palabras-ajolote-camino');
            if (!ajolote) {
                ajolote = document.createElement('img');
                ajolote.className = 'palabras-ajolote-camino';
                ajolote.src = 'assets/ajolotito.png';
                ajolote.alt = '';
                ajolote.draggable = false;
                contenedor.appendChild(ajolote);
            }
            ajolote.style.left = `${rectDestino.left + rectDestino.width / 2 - limites.left}px`;
            ajolote.style.top = `${rectDestino.top - limites.top}px`;
            if (nivelAnteriorAjoloteLectura !== null && nivelAnteriorAjoloteLectura < indiceDestino) {
                ajolote.classList.remove('palabras-ajolote-caminando');
                void ajolote.offsetWidth;
                ajolote.classList.add('palabras-ajolote-caminando');
            }
            nivelAnteriorAjoloteLectura = indiceDestino;
            mundoAnteriorAjoloteLectura = mundoSeleccionadoLectura;
        }

        async function iniciarModuloLecturaNivel(nivel, indiceLeccion) {
            const progreso = await obtenerProgresoAlumno();
            const leccion = leccionesLectura[indiceLeccion];
            const progresoNivel = progreso[`lecturas_${nivel}`] || 0;
            const indiceCirculoActivo = leccionesLectura.slice(0, indiceLeccion).filter(item => item.nivel === nivel).length;
            const nivelAnterior = nivel === 'medio' ? progreso.lecturas_facil || 0 : progreso.lecturas_medio || 0;
            if (!leccion || leccion.nivel !== nivel) return mostrarAlerta('No se pudo abrir este círculo. Vuelve al camino e inténtalo de nuevo.', 'error');
            if (progresoNivel >= (indiceCirculoActivo + 1) * 5) { 
                modoRepasoLectura = true;
                leccionLecturaActual = leccion;
                indiceFraseLecturaActual = 0;
                nivelLecturaSeleccionado = nivel;
                cambiarPantalla('pantalla-lectura');
                prepararModuloLectura();
                return;
            }
            modoRepasoLectura = false;
            const zonaAnterior = configuracionLecturas[configuracionLecturas.findIndex(item => item.nivel === nivel) - 1];
            if (nivel !== 'facil' && zonaAnterior && nivelAnterior < zonaAnterior.frases) {
                return mostrarAlerta(`🔒 Completa los ${zonaAnterior.cantidad} niveles de la región anterior para desbloquear esta.`, 'error');
            }
            if (indiceCirculoActivo !== Math.floor(progresoNivel / 5) || progresoNivel >= configuracionLecturas.find(configuracion => configuracion.nivel === nivel).frases) {
                return mostrarAlerta('Completa las cinco frases del círculo disponible para continuar.', 'error');
            }
            leccionLecturaActual = leccion;
            indiceFraseLecturaActual = progresoNivel % 5;
            nivelLecturaSeleccionado = nivel;
            cambiarPantalla('pantalla-lectura');
            prepararModuloLectura();
        }

        // Bosque: frases del grado. Pradera y Montaña: un cuento del grado en 5 partes (ver js/datos-aprendizaje.js).
        function contenidoLeccionLectura(leccion) {
            return { frases: leccion.frases, titulo: leccion.cuento || '' };
        }

        function prepararModuloLectura() {
            window.Companero?.ocultarHoja();
            const contenido = contenidoLeccionLectura(leccionLecturaActual);
            textoLecturaActual = contenido.frases[indiceFraseLecturaActual];
            palabrasOriginalesArray = textoLecturaActual.split(' ');
            palabrasReconocidasSet.clear();
            tokensPreviosVoz = [];
            finalizandoLectura = false;

            const numeroNivel = leccionesLectura.indexOf(leccionLecturaActual) + 1;
            document.getElementById('titulo-nivel-lectura-activo').innerText = `Nivel ${numeroNivel}${modoRepasoLectura ? ' · Repaso' : ''}`;
            document.querySelector('#pantalla-lectura .lectura-instruccion').innerText = contenido.titulo ? `📖 ${contenido.titulo}` : 'Lee en voz alta';
            const segmentos = document.getElementById('lectura-segmentos');
            segmentos.replaceChildren(...Array.from({ length: 5 }, (_, indice) => {
                const segmento = document.createElement('span');
                segmento.className = indice < indiceFraseLecturaActual ? 'lleno' : indice === indiceFraseLecturaActual ? 'actual' : '';
                return segmento;
            }));
            segmentos.setAttribute('aria-label', `${contenido.titulo ? 'Parte' : 'Frase'} ${indiceFraseLecturaActual + 1} de 5`);

            const contenedor = document.getElementById('texto-lectura-contenedor');
            contenedor.innerHTML = '';
            contenedor.classList.toggle('texto-largo', palabrasOriginalesArray.length > 14);
            palabrasOriginalesArray.forEach((palabra, index) => {
                const span = document.createElement('span');
                span.className = 'palabra-lectura';
                span.innerText = palabra; span.id = `palabra-${index}`;
                contenedor.appendChild(span);
                hacerHablable(span, () => palabra);
            });

            document.getElementById('texto-estado-voz').innerText = "Toca el micrófono para empezar.";
            document.getElementById('indicador-grabacion').style.opacity = "0.3";
            document.getElementById('btn-iniciar-voz').classList.remove('oculta');
            document.getElementById('btn-terminar-voz').classList.add('oculta');
            window.Companero?.decir('leyendo', indiceFraseLecturaActual === 0
                ? 'Toca 🎤 y lee en voz alta. ¡Yo te acompaño!'
                : `${contenido.titulo ? 'Parte' : 'Frase'} ${indiceFraseLecturaActual + 1} de 5. ¡Vamos!`);
        }

        // Al fallar: las palabras que no se escucharon se marcan para que el alumno sepa cuáles repetir.
        function marcarPalabrasFaltantes() {
            palabrasOriginalesArray.forEach((_, indice) => {
                const span = document.getElementById(`palabra-${indice}`);
                if (span && !palabrasReconocidasSet.has(indice)) span.classList.add('palabra-faltante');
            });
        }

        function volverAlMapaLectura() {
            window.Companero?.ocultarHoja();
            vistaMundosLectura = false;
            cambiarPantalla('pantalla-niveles-lectura');
            actualizarInterfazNivelesLectura();
        }

        function siguienteLeccionLectura() {
            const indice = leccionesLectura.indexOf(leccionLecturaActual) + 1;
            return indice > 0 && indice < leccionesLectura.length ? { indice, leccion: leccionesLectura[indice] } : null;
        }

        function mostrarResultadoLectura(opciones) {
            if (window.Companero && document.getElementById('hoja-resultado')) return window.Companero.mostrarHoja(opciones);
            // Respaldo si el módulo de experiencia no cargó
            mostrarAlerta(`<b>${escaparHTML(opciones.titulo)}</b><br>${escaparHTML(opciones.detalle || '')}`, opciones.tipo === 'exito' ? 'exito' : 'error');
        }

        const FELICITACIONES_LECTURA = ['¡Excelente!', '¡Muy bien!', '¡Increíble!', '¡Así se lee!', '¡Lo lograste!'];

        function encontrarIndicesPalabrasReconocidas(palabrasObjetivo, palabrasDichas) {
            const maximoGrupo = 4;
            const coincidenciasEntreGrupos = (indiceObjetivo, indiceDicho) => {
                const coincidencias = [];
                let textoObjetivo = '';
                for (let palabrasObjetivoGrupo = 1; palabrasObjetivoGrupo <= maximoGrupo && indiceObjetivo + palabrasObjetivoGrupo <= palabrasObjetivo.length; palabrasObjetivoGrupo++) {
                    const palabraObjetivo = palabrasObjetivo[indiceObjetivo + palabrasObjetivoGrupo - 1];
                    if (palabraObjetivo.length > 4 && palabrasObjetivoGrupo > 1) break;
                    textoObjetivo += palabraObjetivo;

                    let textoDicho = '';
                    for (let palabrasDichasGrupo = 1; palabrasDichasGrupo <= maximoGrupo && indiceDicho + palabrasDichasGrupo <= palabrasDichas.length; palabrasDichasGrupo++) {
                        const palabraDicha = palabrasDichas[indiceDicho + palabrasDichasGrupo - 1];
                        if (palabraDicha.length > 12 && palabrasDichasGrupo > 1) break;
                        textoDicho += palabraDicha;
                        const contraccion = palabrasObjetivoGrupo === 1 && palabrasDichasGrupo === 2 && (
                            (palabrasObjetivo[indiceObjetivo] === 'al' &&
                                palabrasDichas[indiceDicho] === 'a' && palabrasDichas[indiceDicho + 1] === 'el') ||
                            (palabrasObjetivo[indiceObjetivo] === 'del' &&
                                palabrasDichas[indiceDicho] === 'de' && palabrasDichas[indiceDicho + 1] === 'el')
                        );
                        const coincide = sonIguales(textoObjetivo, textoDicho);
                        if (contraccion || coincide) {
                            coincidencias.push({
                                palabrasObjetivo: palabrasObjetivoGrupo,
                                palabrasDichas: palabrasDichasGrupo
                            });
                        }
                    }
                }
                return coincidencias;
            };
            const coincidencias = Array.from(
                { length: palabrasObjetivo.length + 1 },
                () => new Array(palabrasDichas.length + 1).fill(0)
            );

            for (let indiceObjetivo = palabrasObjetivo.length - 1; indiceObjetivo >= 0; indiceObjetivo--) {
                for (let indiceDicho = palabrasDichas.length - 1; indiceDicho >= 0; indiceDicho--) {
                    let mejorCoincidencia = Math.max(
                        coincidencias[indiceObjetivo + 1][indiceDicho],
                        coincidencias[indiceObjetivo][indiceDicho + 1]
                    );
                    coincidenciasEntreGrupos(indiceObjetivo, indiceDicho).forEach(grupo => {
                        mejorCoincidencia = Math.max(
                            mejorCoincidencia,
                            grupo.palabrasObjetivo +
                                coincidencias[indiceObjetivo + grupo.palabrasObjetivo][indiceDicho + grupo.palabrasDichas]
                        );
                    });
                    coincidencias[indiceObjetivo][indiceDicho] = mejorCoincidencia;
                }
            }

            const indicesReconocidos = [];
            let indiceObjetivo = 0;
            let indiceDicho = 0;
            while (indiceObjetivo < palabrasObjetivo.length && indiceDicho < palabrasDichas.length) {
                const grupo = coincidenciasEntreGrupos(indiceObjetivo, indiceDicho)
                    .find(opcion => opcion.palabrasObjetivo +
                        coincidencias[indiceObjetivo + opcion.palabrasObjetivo][indiceDicho + opcion.palabrasDichas] ===
                        coincidencias[indiceObjetivo][indiceDicho]);
                if (grupo) {
                    for (let indice = 0; indice < grupo.palabrasObjetivo; indice++) {
                        indicesReconocidos.push(indiceObjetivo + indice);
                    }
                    indiceObjetivo += grupo.palabrasObjetivo;
                    indiceDicho += grupo.palabrasDichas;
                } else if (coincidencias[indiceObjetivo + 1][indiceDicho] >= coincidencias[indiceObjetivo][indiceDicho + 1]) {
                    indiceObjetivo++;
                } else {
                    indiceDicho++;
                }
            }

            return indicesReconocidos;
        }

        function indicesMejorHipotesisVoz(palabrasObjetivo, tokensPrevios, resultados) {
            const opciones = resultados.map(resultado =>
                Array.from(resultado).map(alternativa => alternativa.transcript)
            );
            const principal = opciones.map(alternativas => alternativas[0] || '');
            const hipotesis = [principal];
            opciones.forEach((alternativas, indiceResultado) => {
                alternativas.slice(1).forEach(alternativa => {
                    const variante = principal.slice();
                    variante[indiceResultado] = alternativa;
                    hipotesis.push(variante);
                });
            });

            let mejoresIndices = [];
            hipotesis.forEach(transcripciones => {
                const tokens = transcripciones
                    .flatMap(texto => normalizarFonetica(texto).split(' '))
                    .filter(Boolean);
                const indices = encontrarIndicesPalabrasReconocidas(
                    palabrasObjetivo,
                    tokensPrevios.concat(tokens)
                );
                if (indices.length > mejoresIndices.length) mejoresIndices = indices;
            });
            return mejoresIndices;
        }

        function esDispositivoMovilLectura() {
            const ua = navigator.userAgent || '';
            return /Android|iPhone|iPad|iPod|Mobile|IEMobile|Windows Phone/i.test(ua) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        }

        async function comenzarGrabacionVoz() {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (lecturaVozActiva || finalizandoLectura) return;
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            const problemaVoz = diagnosticarVoz();
            if (problemaVoz) return mostrarAlerta(problemaVoz, 'error');
            const esMovil = esDispositivoMovilLectura();
            const frecuenciaBase = Number(sessionStorage.getItem('frecuencia_base'));
            if (!esMovil && (!Number.isFinite(frecuenciaBase) || frecuenciaBase <= 0)) {
                return mostrarAlerta('Este alumno no tiene una voz de referencia registrada. Pide al maestro que vuelva a registrar su voz antes de practicar.', 'error');
            }
            const palabrasObjetivo = palabrasOriginalesArray.map(normalizarFonetica);
            let primeraSesion = true;
            let cierresInmediatos = 0;
            let reintentosInicio = 0;
            lecturaVozActiva = true;
            tokensPreviosVoz = [];

            const restablecerBotones = () => {
                document.getElementById('btn-iniciar-voz').classList.remove('oculta');
                document.getElementById('btn-terminar-voz').classList.add('oculta');
                document.getElementById('indicador-grabacion').style.opacity = "0.3";
            };

            document.getElementById('texto-estado-voz').innerText = 'Conectando el micrófono…';
            if (esMovil) {
                detenerCapturaFrecuencia();
            } else {
                const capturaIniciada = await iniciarCapturaFrecuencia();
                if (!capturaIniciada) {
                    lecturaVozActiva = false;
                    restablecerBotones();
                    return mostrarAlerta('No se pudo acceder al micrófono para validar la voz. Revisa el permiso e inténtalo de nuevo.', 'error');
                }
            }

            const abrirSesion = () => {
                let rec;
                try {
                    rec = new SpeechRecognition();
                } catch (error) {
                    if (esMovil && reintentosInicio < 3 && lecturaVozActiva && !finalizandoLectura) {
                        reintentosInicio++;
                        console.warn('[Lectura] Se reintentará crear el reconocimiento de voz:', error);
                        setTimeout(() => {
                            if (lecturaVozActiva && !finalizandoLectura) abrirSesion();
                        }, 350 * reintentosInicio);
                        return;
                    }
                    lecturaVozActiva = false;
                    detenerCapturaFrecuencia();
                    restablecerBotones();
                    console.error('[Lectura] No se pudo crear el reconocimiento de voz:', error);
                    mostrarAlerta('No se pudo iniciar el reconocimiento de voz. Inténtalo otra vez.', 'error');
                    return;
                }
                reconocimientoVoz = rec;
                rec.lang = 'es-MX';
                rec.continuous = !esMovil;
                rec.interimResults = !esMovil;
                rec.maxAlternatives = 3;
                let tokensSesion = [];
                const resultadosFinales = new Map();
                const inicioSesion = Date.now();

                rec.onstart = function() {
                    reintentosInicio = 0;
                    if (primeraSesion) { tiempoInicioLectura = Date.now(); primeraSesion = false; }
                    document.getElementById('indicador-grabacion').style.opacity = "1";
                    document.getElementById('texto-estado-voz').innerText = "Te escucho… lee en voz alta";
                    document.getElementById('btn-iniciar-voz').classList.add('oculta');
                    document.getElementById('btn-terminar-voz').classList.remove('oculta');
                    if (cierresInmediatos === 0 && palabrasReconocidasSet.size === 0) {
                        window.Companero?.decir('leyendo', 'Te escucho… 👂', { duracion: 0 });
                    }
                };

                rec.onresult = function(event) {
                    const intermedios = [];
                    for (let indice = 0; indice < event.results.length; indice++) {
                        const resultado = event.results[indice];
                        const alternativas = Array.from(resultado, alternativa => ({ transcript: alternativa.transcript }));
                        if (resultado.isFinal) resultadosFinales.set(indice, alternativas);
                        else intermedios.push(alternativas);
                    }
                    const resultados = [
                        ...Array.from(resultadosFinales.entries())
                            .sort((a, b) => a[0] - b[0])
                            .map(([, alternativas]) => alternativas),
                        ...intermedios
                    ];
                    const finalesOrdenados = Array.from(resultadosFinales.entries()).sort((a, b) => a[0] - b[0]);
                    tokensSesion = finalesOrdenados
                        .flatMap(([, alternativas]) => normalizarFonetica(alternativas[0]?.transcript || '').split(' '))
                        .filter(Boolean);
                    const textoActual = resultados
                        .map(alternativas => alternativas[0]?.transcript || '')
                        .filter(Boolean)
                        .join(' ');
                    const ultimoIntermedio = intermedios.length
                        ? intermedios[intermedios.length - 1][0]?.transcript
                        : '';
                    const ultimoFinal = finalesOrdenados.length
                        ? finalesOrdenados[finalesOrdenados.length - 1][1][0]?.transcript
                        : '';
                    const textoEscuchado = ultimoIntermedio || ultimoFinal || textoActual;
                    if (textoEscuchado) {
                        document.getElementById('texto-estado-voz').innerText = `Te escuché: ${textoEscuchado}`;
                    }
                    const marcadas = new Set(indicesMejorHipotesisVoz(palabrasObjetivo, tokensPreviosVoz, resultados));
                    const antes = palabrasReconocidasSet.size;
                    marcadas.forEach(index => {
                        const spanWord = document.getElementById(`palabra-${index}`);
                        palabrasReconocidasSet.add(index);
                        if (spanWord) spanWord.classList.add('palabra-leida');
                    });
                    const total = palabrasOriginalesArray.length;
                    if (antes === 0 && palabrasReconocidasSet.size > 0 && palabrasReconocidasSet.size < total) {
                        window.Companero?.decir('animo', '¡Eso! Sigue así 👏', { duracion: 0 });
                    }
                    // Si ya leyó todas las palabras, se evalúa sola (no hace falta tocar "Ya terminé").
                    if (palabrasReconocidasSet.size >= total && lecturaVozActiva && !finalizandoLectura) {
                        setTimeout(() => { if (lecturaVozActiva && !finalizandoLectura) finalizarLecturaVoz(); }, 600);
                    }
                };

                rec.onerror = function(event) {
                    if (finalizandoLectura) return;
                    if (palabrasReconocidasSet.size >= palabrasOriginalesArray.length) {
                        finalizarLecturaVoz();
                        return;
                    }
                    if (event.error === 'not-allowed') {
                        lecturaVozActiva = false; detenerCapturaFrecuencia(); restablecerBotones();
                        mostrarAlerta("No tengo permiso para usar el micrófono. Actívalo en el navegador y vuelve a intentar.", 'error');
                    } else if (event.error === 'service-not-allowed' || event.error === 'language-not-supported' || (event.error === 'network' && navigator.onLine)) {
                        lecturaVozActiva = false; detenerCapturaFrecuencia(); restablecerBotones();
                        mostrarAlerta(MENSAJE_SERVICIO_VOZ, 'error');
                    } else if (event.error === 'network') {
                        lecturaVozActiva = false; detenerCapturaFrecuencia(); restablecerBotones();
                        mostrarAlerta("Se perdió la conexión a internet. El reconocimiento de voz la necesita.", 'error');
                    }
                };

                rec.onend = function() {
                    if (reconocimientoVoz === rec) reconocimientoVoz = null;
                    if (!lecturaVozActiva) {
                        if (resolverFinReconocimientoVoz) {
                            const resolver = resolverFinReconocimientoVoz;
                            resolverFinReconocimientoVoz = null;
                            resolver();
                        }
                        return;
                    }
                    if (palabrasReconocidasSet.size >= palabrasOriginalesArray.length) {
                        finalizarLecturaVoz();
                        return;
                    }
                    cierresInmediatos = (tokensSesion.length === 0 && Date.now() - inicioSesion < 3000) ? cierresInmediatos + 1 : 0;
                    if (cierresInmediatos >= 5) { // el motor se cierra al instante: no hay servicio de voz que lo atienda
                        lecturaVozActiva = false; detenerCapturaFrecuencia(); restablecerBotones();
                        return mostrarAlerta(MENSAJE_SERVICIO_VOZ, 'error');
                    }
                    tokensPreviosVoz = tokensPreviosVoz.concat(tokensSesion);
                    setTimeout(() => { if (lecturaVozActiva && !finalizandoLectura) abrirSesion(); }, esMovil ? 500 : 150);
                };
                try {
                    rec.start();
                } catch (error) {
                    if (esMovil && reintentosInicio < 3 && lecturaVozActiva && !finalizandoLectura) {
                        reintentosInicio++;
                        console.warn('[Lectura] Se reintentará iniciar el reconocimiento de voz:', error);
                        setTimeout(() => {
                            if (lecturaVozActiva && !finalizandoLectura) abrirSesion();
                        }, 350 * reintentosInicio);
                        return;
                    }
                    lecturaVozActiva = false;
                    detenerCapturaFrecuencia();
                    restablecerBotones();
                    console.error('[Lectura] No se pudo iniciar el reconocimiento de voz:', error);
                    mostrarAlerta('No se pudo iniciar el reconocimiento de voz. Inténtalo otra vez.', 'error');
                }
            };
            abrirSesion();
        }

        async function finalizarLecturaVoz() {
            if (finalizandoLectura) return;
            finalizandoLectura = true;
            lecturaVozActiva = false;
            document.getElementById('btn-terminar-voz').classList.add('oculta');
            document.getElementById('indicador-grabacion').style.opacity = "0.3";
            document.getElementById('texto-estado-voz').innerText = "Revisando tu lectura…";
            if (reconocimientoVoz) {
                const reconocimientoActivo = reconocimientoVoz;
                await new Promise(resolve => {
                    let resuelto = false;
                    const terminarEspera = () => {
                        if (resuelto) return;
                        resuelto = true;
                        if (resolverFinReconocimientoVoz === terminarEspera) resolverFinReconocimientoVoz = null;
                        clearTimeout(limiteEspera);
                        resolve();
                    };
                    const limiteEspera = setTimeout(terminarEspera, 700);
                    resolverFinReconocimientoVoz = terminarEspera;
                    try { reconocimientoActivo.stop(); } catch (error) {
                        console.error('[Lectura] No se pudo detener el reconocimiento de voz:', error);
                        terminarEspera();
                    }
                });
            }
            window.Companero?.decir('pensando', 'Mmm… déjame revisar 🤔', { duracion: 0 });

            const intentarDeNuevo = { texto: 'Intentar de nuevo', accion: prepararModuloLectura };
            const salirAlMapa = { texto: 'Ir al mapa', accion: volverAlMapaLectura, secundario: true };
            const frecuenciaActual = detenerCapturaFrecuencia();
            if (!esDispositivoMovilLectura()) {
                const frecuenciaBase = parseFloat(sessionStorage.getItem('frecuencia_base')) || 0;
                const validacionVoz = validarFrecuenciaVoz(frecuenciaBase, frecuenciaActual, muestrasFrecuenciaCapturadas);

                if (!validacionVoz.valida) {
                    mostrarResultadoLectura({
                        tipo: 'error', pose: 'pensando',
                        titulo: validacionVoz.vozDetectada ? 'Advertencia: el tono se aleja del registrado' : 'No detectamos una voz clara',
                        detalle: validacionVoz.vozDetectada
                            ? 'El tono puede cambiar al hablar o leer rápido. Intenta leer con tu voz normal. Esta práctica no se guardó.'
                            : 'No pudimos validar la voz del alumno. Esta práctica no se guardó; revisa el micrófono e inténtalo de nuevo.',
                        botones: [intentarDeNuevo, salirAlMapa]
                    });
                    return;
                }
            }
             //Registrar palabras no reconocidas en lecturavoz
            const segundosTranscurridos = Math.max(1, (Date.now() - tiempoInicioLectura) / 1000);
            const idAlumno = sessionStorage.getItem('id_alumno_activo');
            const palabrasFallidas = new Set();
            palabrasOriginalesArray.forEach((palabra, indice) => {
                if (palabrasReconocidasSet.has(indice)) return;
                const palabraLimpia = normalizarPalabraClinica(palabra);
                if (Array.from(palabraLimpia).length >= LETRAS_MINIMAS_CLINICA) {
                    palabrasFallidas.add(palabraLimpia);
                }
            });
            if (idAlumno && palabrasFallidas.size > 0) {
                void (async () => {
                    try {
                        await new Promise(resolve => setTimeout(resolve, 700));
                        await registrarErroresPalabras([...palabrasFallidas]);
                    } catch (error) {
                        console.error('[Lectura] No se pudieron guardar las palabras no reconocidas:', error);
                    }
                })();
            }
            //Mariela
            const totalPalabras = palabrasOriginalesArray.length;
            const precision = Math.round((palabrasReconocidasSet.size / totalPalabras) * 100);
            const ppm = (segundosTranscurridos / 60) > 0 ? Math.round(palabrasReconocidasSet.size / (segundosTranscurridos / 60)) : 0;
            // Al alumno solo se le muestra qué tan bien leyó (estrellas y palabras leídas).
            // Las PPM y el tiempo se guardan para el maestro y la familia, pero no se le enseñan
            // al niño para no presionarlo a leer rápido en lugar de leer bien.
            const estrellas = precision >= 100 ? '⭐⭐⭐' : precision >= 90 ? '⭐⭐' : '⭐';
            const datos = [
                { icono: '', texto: estrellas },
                { icono: '✅', texto: `${palabrasReconocidasSet.size} de ${totalPalabras} palabras` }
            ];
            // En textos largos el reconocimiento de voz se equivoca más: basta con el 90 %
            const aprobada = precision >= (totalPalabras <= 12 ? PRECISION_MINIMA_LECTURA : 90);

            // Big Data: evento crudo de la lectura hacia MQTT → Data Lake (RAW).
            // Se manda sin recortar (la limpieza se hace después con Pandas).
            if (idAlumno) window.Telemetria?.publicar('lectura', {
                id_alumno: idAlumno,
                nivel: nivelLecturaSeleccionado,
                modo: modoRepasoLectura ? 'repaso' : 'normal',
                frase: indiceFraseLecturaActual + 1,
                total_palabras: totalPalabras,
                palabras_reconocidas: palabrasReconocidasSet.size,
                segundos: segundosTranscurridos,
                ppm,
                precision,
                aprobada,
                palabras_fallidas: [...palabrasFallidas]
            });

            if (!aprobada) {
                marcarPalabrasFaltantes();
                document.getElementById('texto-estado-voz').innerText = "Las palabras en rojo no se escucharon.";
            }
            const resultadoFallido = () => mostrarResultadoLectura({
                tipo: 'error',
                titulo: '¡Casi! Inténtalo otra vez',
                detalle: `Leíste ${palabrasReconocidasSet.size} de ${totalPalabras} palabras. Toca las rojas para escucharlas 🔊`,
                botones: [intentarDeNuevo, salirAlMapa]
            });

            if (!aprobada) {
                resultadoFallido();
                if (idAlumno && !modoRepasoLectura) {
                    void (async () => {
                        try {
                            const registro = await rpcAlumno('alumno_registrar_lectura', {
                                p_ppm: Math.max(0, Math.min(400, Math.round(Number(ppm) || 0))),
                                p_palabras: Math.min(400, palabrasReconocidasSet.size),
                                p_segundos: Math.min(900, Math.round(segundosTranscurridos * 10) / 10)
                            });
                            if (registro.error) {
                                const respaldo = await rpcAlumno('alumno_registrar_lectura', {
                                    p_ppm: Math.max(0, Math.min(400, Math.round(Number(ppm) || 0)))
                                });
                                if (respaldo.error) {
                                    console.error('[Lectura] No se pudo guardar el registro de la lectura:', respaldo.error);
                                }
                            }
                        } catch (error) {
                            console.error('[Lectura] No se pudo guardar el registro de la lectura:', error);
                        }
                    })();
                }
                return;
            }

            if (idAlumno && modoRepasoLectura) {
                if (aprobada) {
                    await registrarPracticaParaRacha();
                    indiceFraseLecturaActual++;
                    if (indiceFraseLecturaActual >= 5) {
                        modoRepasoLectura = false;
                        mostrarResultadoLectura({
                            tipo: 'exito', titulo: '¡Repaso completado! 🎉',
                            detalle: 'Repasar no suma puntos, pero te hace más fuerte.',
                            datos, botones: [{ texto: 'Volver al mapa', accion: volverAlMapaLectura }]
                        });
                    } else {
                        mostrarResultadoLectura({
                            tipo: 'exito', titulo: FELICITACIONES_LECTURA[Math.floor(Math.random() * FELICITACIONES_LECTURA.length)],
                            detalle: `Repaso · frase ${indiceFraseLecturaActual} de 5`,
                            datos, botones: [{ texto: 'Continuar', accion: prepararModuloLectura }]
                        });
                    }
                } else {
                    resultadoFallido();
                }
                return;
            }
            if (idAlumno) {
                const ppmGuardar = Math.max(0, Math.min(400, Math.round(Number(ppm) || 0)));
                const registro = await rpcAlumno('alumno_registrar_lectura', {
                    p_ppm: ppmGuardar,
                    p_palabras: Math.min(400, palabrasReconocidasSet.size),
                    p_segundos: Math.min(900, Math.round(segundosTranscurridos * 10) / 10)
                });
                if (registro.error) await rpcAlumno('alumno_registrar_lectura', { p_ppm: ppmGuardar });
                if (aprobada) {
                    await registrarPracticaParaRacha();
                    let progreso = await obtenerProgresoAlumno();
                    if (nivelLecturaSeleccionado === 'facil') progreso.lecturas_facil = (progreso.lecturas_facil || 0) + 1;
                    if (nivelLecturaSeleccionado === 'medio') progreso.lecturas_medio = (progreso.lecturas_medio || 0) + 1;
                    if (nivelLecturaSeleccionado === 'avanzado') progreso.lecturas_avanzado = (progreso.lecturas_avanzado || 0) + 1;
                    await guardarProgresoAlumno(progreso);

                    const frasesNivel = progreso[`lecturas_${nivelLecturaSeleccionado}`] || 0;
                    const frasesEnCirculo = frasesNivel % 5;
                    const configuracion = configuracionLecturas.find(item => item.nivel === nivelLecturaSeleccionado);
                    // Al volver, el mapa abre en el mundo donde quedó el siguiente nivel
                    zonaMapaLecturaActual = nivelLecturaSeleccionado;
                    mundoSeleccionadoLectura = Math.floor(Math.min(configuracion.cantidad - 1, Math.floor(frasesNivel / 5)) / NIVELES_POR_MUNDO_LECTURA);

                    if (frasesEnCirculo !== 0) {
                        indiceFraseLecturaActual = frasesEnCirculo;
                        mostrarResultadoLectura({
                            tipo: 'exito', titulo: FELICITACIONES_LECTURA[Math.floor(Math.random() * FELICITACIONES_LECTURA.length)],
                            detalle: `Llevas ${frasesEnCirculo} de 5 frases`,
                            datos, botones: [{ texto: 'Continuar', accion: prepararModuloLectura }]
                        });
                    } else {
                        const siguiente = siguienteLeccionLectura();
                        mostrarResultadoLectura({
                            tipo: 'exito', titulo: '¡Nivel completado! 🏆',
                            detalle: siguiente ? '¡Leíste las 5 frases! ¿Seguimos?' : '¡Terminaste todas las lecturas! Eres increíble.',
                            datos,
                            botones: siguiente
                                ? [{ texto: 'Siguiente nivel →', accion: () => iniciarModuloLecturaNivel(siguiente.leccion.nivel, siguiente.indice) },
                                   { texto: 'Ver el mapa', accion: volverAlMapaLectura, secundario: true }]
                                : [{ texto: 'Ver el mapa', accion: volverAlMapaLectura }]
                        });
                    }
                } else {
                    resultadoFallido();
                }
                return;
            }
            volverAlMapaLectura();
        }

        function detenerLecturaYVolver() {
            lecturaVozActiva = false;
            if (reconocimientoVoz) { try { reconocimientoVoz.stop(); } catch(e) {} }
            volverAlMapaLectura();
        }
