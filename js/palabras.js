const estadoCapitulosPalabras = new Map();
const mundosSeleccionadosPalabras = new Map();
const NIVELES_POR_MUNDO_PALABRAS = 10;
const columnasZigzagPalabras = [2, 4, 6, 5, 3, 1, 2, 4, 6, 4];
let zonaMapaPalabrasActual = null;
let vistaMundosPalabras = true;
let nivelAnteriorAjolote = null;
let mundoAnteriorAjolote = null;
let zonaAnteriorAjolote = null;
let animacionAjolotePalabras = null;
const zonasPalabras = {
    facil: 'Bosque de sílabas',
    medio: 'Pradera de palabras',
    avanzado: 'Montaña de retos'
};
const temasMundosPalabras = {
    facil: {
        icono: '🌲',
        iconos: ['🌲', '🍄', '🦊', '🌳', '🦋', '🐿️'],
        decoraciones: [['🌳', '🍄', '🌿'], ['🌲', '🌼', '🪵'], ['🌳', '🦋', '🍃'], ['🌿', '🐿️', '🍄']],
        clase: 'bosque'
    },
    medio: {
        icono: '🌼',
        iconos: ['🌼', '🌷', '🐝', '🌻', '🦋', '🌺'],
        decoraciones: [['🌷', '🐝', '🌿'], ['🌼', '🦋', '🍃'], ['🌻', '🐝', '🌱'], ['🌺', '🌿', '🌼']],
        clase: 'pradera'
    },
    avanzado: {
        icono: '🏔️',
        iconos: ['🏔️', '🗻', '❄️', '🦅', '⛰️', '🧊'],
        decoraciones: [['🪨', '🦅', '❄️'], ['🏔️', '🧊', '🌨️'], ['🪨', '❄️', '🦅'], ['🗻', '🌨️', '🪨']],
        clase: 'montana'
    }
};
const insigniasCaminoPalabras = [
    { nombre: 'Semilla curiosa', icono: '🌱' },
    { nombre: 'Abeja exploradora', icono: '🐝' },
    { nombre: 'Flor de palabras', icono: '🌼' },
    { nombre: 'Amiga del bosque', icono: '🐿️' },
    { nombre: 'Mariposa lectora', icono: '🦋' },
    { nombre: 'Guardián del camino', icono: '🧭' },
    { nombre: 'Árbol de sabiduría', icono: '🌳' },
    { nombre: 'Tesoro de palabras', icono: '💎' },
    { nombre: 'Estrella brillante', icono: '⭐' },
    { nombre: 'Gran exploradora', icono: '🏅' }
];

function claveProgresoLeccionPalabras(leccion) {
    const idAlumno = sessionStorage.getItem('id_alumno_activo');
    const indiceLeccion = leccionesPalabras.indexOf(leccion);
    if (!idAlumno || indiceLeccion < 0) return null;
    return `fluidamente:palabras:${idAlumno}:${leccion.nivel}:${indiceLeccion}`;
}

function cargarProgresoLeccionPalabras(leccion, progresoInicial) {
    const estadoVacio = { creditosPrevios: progresoInicial, palabras: new Set() };
    const clave = claveProgresoLeccionPalabras(leccion);
    if (!clave) return estadoVacio;

    try {
        const guardado = JSON.parse(localStorage.getItem(clave) || 'null');
        if (!guardado || !Array.isArray(guardado.palabras)) return estadoVacio;
        const palabrasValidas = guardado.palabras.filter(palabra => leccion.palabras.includes(palabra));
        const creditosPrevios = Math.min(5, Math.max(0, Math.floor(Number(guardado.creditosPrevios) || 0)));
        const palabras = new Set(palabrasValidas);
        if (creditosPrevios + palabras.size !== progresoInicial) return estadoVacio;
        return {
            creditosPrevios,
            palabras
        };
    } catch (error) {
        console.error('[Palabras] No se pudo recuperar el progreso de la lección:', error);
        return estadoVacio;
    }
}

function guardarProgresoLeccionPalabras(leccion) {
    const clave = claveProgresoLeccionPalabras(leccion);
    if (!clave) return;

    try {
        localStorage.setItem(clave, JSON.stringify({
            creditosPrevios: progresoLeccionPalabrasInicial,
            palabras: [...palabrasLeccionCompletadas]
        }));
    } catch (error) {
        console.error('[Palabras] No se pudo guardar el progreso de la lección:', error);
        mostrarAlerta('No se pudo guardar qué palabras ya completaste en este dispositivo.', 'error');
    }
}

async function actualizarInterfazNiveles(preservarPractica = false) {
            const progreso = await obtenerProgresoAlumno();
            const practicaVisible = preservarPractica && !document.getElementById('practica-palabras').classList.contains('oculta');
            const ruta = document.getElementById('ruta-palabras');
            const selectorMundos = document.getElementById('selector-mundos-palabras');
            ruta.innerHTML = '';
            selectorMundos.innerHTML = '';
            let indiceGlobal = 0;
    let nivelActivo = configuracionNivelesPalabras[configuracionNivelesPalabras.length - 1].nivel;

    for (let indice = 0; indice < configuracionNivelesPalabras.length; indice++) {
        const configuracion = configuracionNivelesPalabras[indice];
        const nivelAnteriorCompleto = indice === 0 ||
            (progreso[configuracionNivelesPalabras[indice - 1].nivel] || 0) >= configuracionNivelesPalabras[indice - 1].meta;
        if (nivelAnteriorCompleto && (progreso[configuracion.nivel] || 0) < configuracion.meta) {
            nivelActivo = configuracion.nivel;
            break;
        }
    }

            renderizarSelectorMundosPalabras(progreso, nivelActivo);
            configuracionNivelesPalabras.forEach((configuracion, indiceNivel) => {
                const progresoNivel = Math.min(configuracion.meta, progreso[configuracion.nivel] || 0);
                const unidad = obtenerUnidadNivelPalabras(configuracion.nivel);
                const nivelDesbloqueado = indiceNivel === 0 ||
                    (progreso[configuracionNivelesPalabras[indiceNivel - 1].nivel] || 0) >= configuracionNivelesPalabras[indiceNivel - 1].meta;
        const abierto = estadoCapitulosPalabras.has(configuracion.nivel)
            ? estadoCapitulosPalabras.get(configuracion.nivel)
            : configuracion.nivel === nivelActivo;
                const circuloDisponible = Math.floor(progresoNivel / 5);
        const totalMundos = Math.ceil(configuracion.cantidad / NIVELES_POR_MUNDO_PALABRAS);
        const mundoActual = Math.min(Math.floor(circuloDisponible / NIVELES_POR_MUNDO_PALABRAS), totalMundos - 1);
        const mundoSeleccionado = Math.min(
            mundosSeleccionadosPalabras.has(configuracion.nivel)
                ? mundosSeleccionadosPalabras.get(configuracion.nivel)
                : mundoActual,
            mundoActual
        );
        const esRepasoMundo = mundoSeleccionado < mundoActual;
        const inicioMundo = mundoSeleccionado * NIVELES_POR_MUNDO_PALABRAS;
        const finMundo = Math.min(configuracion.cantidad, inicioMundo + NIVELES_POR_MUNDO_PALABRAS);
        const nivelesMundoCompletados = circuloDisponible >= finMundo;
        const insigniaMundo = insigniasCaminoPalabras[mundoSeleccionado % insigniasCaminoPalabras.length];
        const panelId = `panel-palabras-${configuracion.nivel}`;
                const capitulo = document.createElement('section');
        capitulo.className = `palabras-capitulo ${nivelDesbloqueado ? '' : 'palabras-capitulo-bloqueado'} ${abierto ? 'palabras-capitulo-abierto' : 'palabras-capitulo-cerrado'}`;
                capitulo.dataset.nivel = configuracion.nivel;
                capitulo.innerHTML = `
            <button class="ruta-capitulo palabras-capitulo-toggle" type="button"
                aria-expanded="${abierto}" aria-controls="${panelId}"
                onclick="alternarCapituloPalabras('${configuracion.nivel}')">
                <span class="palabras-capitulo-titulos">
                    <span class="ruta-capitulo-etiqueta">ZONA ${indiceNivel + 1} · ${configuracion.nombre.toUpperCase()}</span>
                    <span class="palabras-capitulo-nombre" role="heading" aria-level="3">${zonasPalabras[configuracion.nivel]}</span>
                </span>
                <span class="palabras-capitulo-resumen">
                    <span class="ruta-capitulo-progreso">${Math.floor(progresoNivel / 5).toLocaleString('es-MX')} / ${configuracion.cantidad} niveles</span>
                    <span class="palabras-capitulo-flecha" aria-hidden="true">${abierto ? '−' : '+'}</span>
                </span>
            </button>
            <div class="palabras-capitulo-panel" id="${panelId}" ${abierto ? '' : 'hidden'}>
                ${nivelDesbloqueado
                    ? `<div class="palabras-mundo-resumen">
                            <span class="palabras-mundo-etiqueta">🌿 MUNDO ${mundoSeleccionado + 1} DE ${totalMundos}</span>
                            <strong>Niveles ${indiceGlobal + inicioMundo + 1}–${indiceGlobal + finMundo}</strong>
                            <button class="palabras-volver-selector" type="button" onclick="volverSelectorMundosPalabras()">← Volver a las islas</button>
                        </div>
                        <div class="ruta-capitulo-nodos palabras-capitulo-nodos" data-mundo="${mundoSeleccionado}"></div>`
                    : `<div class="palabras-nube-bloqueada" role="status">
                        <span class="palabras-nube-icono" aria-hidden="true">☁️</span>
                        <span>
                            <strong>¡Este mundo está entre las nubes!</strong>
                            <small>Completa el mundo anterior para descubrir sus niveles.</small>
                        </span>
                        <span class="palabras-nube-candado" aria-hidden="true">🔒</span>
                    </div>`}
            </div>
                `;
                ruta.appendChild(capitulo);

        if (!abierto || !nivelDesbloqueado) {
                    indiceGlobal += configuracion.cantidad;
                    return;
                }

                const nodos = capitulo.querySelector('.palabras-capitulo-nodos');

                for (let indice = inicioMundo; indice < finMundo; indice++) {
                    const leccion = leccionesPalabras[indiceGlobal + indice];
                    const completado = indice < circuloDisponible;
                    const activo = !esRepasoMundo && nivelDesbloqueado && indice === circuloDisponible && progresoNivel < configuracion.meta;
                    const bloqueado = !completado && !activo;
                    const indiceEnMundo = indice - inicioMundo;
                    const nodo = document.createElement('div');
                    nodo.className = 'nodo-contenedor nodo-leccion palabras-nodo';
                    nodo.style.gridColumn = String(columnasZigzagPalabras[indiceEnMundo % columnasZigzagPalabras.length]);
                    nodo.style.gridRow = String(Math.floor(indiceEnMundo / 3) + 1);
                    nodo.innerHTML = `
                        <button class="nodo-nivel ${completado ? 'nodo-completado' : activo ? 'nodo-activo' : 'nodo-bloqueado'}"
                            ${activo || completado ? `onclick="seleccionarNivelPalabras('${leccion.nivel}', ${indiceGlobal + indice})"` : 'disabled'}
                            aria-label="${leccion.titulo}, ${completado ? 'completado, toca para repasar' : activo ? 'disponible' : 'bloqueado'}">
                            <span class="nodo-icono">${completado ? '⭐' : bloqueado ? '🔒' : indiceGlobal + indice + 1}</span>
                        </button>
                        <span class="nodo-etiqueta">${leccion.titulo}</span>
                        <span class="nodo-detalle">${completado ? 'Repasar' : activo ? `${progresoNivel % 5} de 5` : ''}</span>
                    `;
                    nodos.appendChild(nodo);

                    if (indice === finMundo - 1) {
                        const regalo = document.createElement('div');
                        regalo.className = `palabras-regalo ${nivelesMundoCompletados ? 'palabras-regalo-desbloqueado' : 'palabras-regalo-bloqueado'}`;
                        regalo.setAttribute('aria-label', nivelesMundoCompletados
                            ? `Insignia ${insigniaMundo.nombre} desbloqueada al completar el mundo ${mundoSeleccionado + 1}`
                            : `Insignia ${insigniaMundo.nombre} bloqueada hasta completar el mundo ${mundoSeleccionado + 1}`);
                        regalo.innerHTML = `
                            <span class="palabras-regalo-icono" aria-hidden="true">${nivelesMundoCompletados ? insigniaMundo.icono : '☁️'}</span>
                            <span>
                                <strong>${nivelesMundoCompletados ? '¡Insignia conseguida!' : 'Insignia por descubrir'}</strong>
                                <small>${insigniaMundo.nombre}</small>
                            </span>
                            <span class="palabras-regalo-estado" aria-hidden="true">${nivelesMundoCompletados ? '✨' : '🔒'}</span>
                        `;
                        regalo.style.gridRow = String(Math.ceil((finMundo - inicioMundo) / 3) + 1);
                        nodos.appendChild(regalo);
                    }
                }
                dibujarCaminoPalabras(nodos);
                indiceGlobal += configuracion.cantidad;
            });
            actualizarProgresoVisiblePalabras(progreso);
            document.getElementById('practica-palabras').classList.toggle('oculta', !practicaVisible);
            selectorMundos.classList.toggle('oculta', practicaVisible || !vistaMundosPalabras);
            ruta.classList.toggle('oculta', practicaVisible || vistaMundosPalabras);
            document.querySelectorAll('.palabras-capitulo').forEach(capitulo => {
                capitulo.classList.toggle('oculta', !vistaMundosPalabras && capitulo.dataset.nivel !== zonaMapaPalabrasActual);
            });
            if (!practicaVisible && !vistaMundosPalabras) {
                requestAnimationFrame(() => {
                    document.querySelectorAll('.palabras-capitulo-abierto .palabras-capitulo-nodos').forEach(dibujarCaminoPalabras);
                });
            } else if (!practicaVisible && vistaMundosPalabras) {
                requestAnimationFrame(() => dibujarCaminoIslasPalabras(selectorMundos.querySelector('.palabras-islas-grid')));
            }
        }

        function renderizarSelectorMundosPalabras(progreso, nivelActivo) {
            const contenedor = document.getElementById('selector-mundos-palabras');
            const indiceSeleccionado = configuracionNivelesPalabras.findIndex(configuracion => configuracion.nivel === zonaMapaPalabrasActual);
            const zonaSeleccionadaDisponible = indiceSeleccionado < 0 || indiceSeleccionado === 0 ||
                (progreso[configuracionNivelesPalabras[indiceSeleccionado - 1].nivel] || 0) >= configuracionNivelesPalabras[indiceSeleccionado - 1].meta;
            if (!zonaSeleccionadaDisponible) zonaMapaPalabrasActual = nivelActivo;
            if (!zonaMapaPalabrasActual) zonaMapaPalabrasActual = nivelActivo;

            contenedor.innerHTML = `
                <div class="palabras-zonas-islas" aria-label="Regiones de aprendizaje"></div>
                <div class="palabras-islas-seccion">
                    <div class="palabras-islas-titulo">
                        <div>
                            <h4>${zonasPalabras[zonaMapaPalabrasActual]}</h4>
                        </div>
                        <span class="palabras-islas-pista">Elige una isla 🏝️</span>
                    </div>
                    <div class="palabras-islas-grid" aria-label="Mundos de aprendizaje"></div>
                </div>
            `;

            const zonas = contenedor.querySelector('.palabras-zonas-islas');
            const islas = contenedor.querySelector('.palabras-islas-grid');
            const indiceGlobalZona = new Map();
            let inicioZona = 0;

            configuracionNivelesPalabras.forEach((configuracion, indice) => {
                indiceGlobalZona.set(configuracion.nivel, inicioZona);
                const progresoZona = Math.min(configuracion.meta, progreso[configuracion.nivel] || 0);
                const completada = progresoZona >= configuracion.meta;
                const desbloqueada = indice === 0 ||
                    (progreso[configuracionNivelesPalabras[indice - 1].nivel] || 0) >= configuracionNivelesPalabras[indice - 1].meta;
                const tema = temasMundosPalabras[configuracion.nivel];
                const nivelesCompletados = Math.floor(progresoZona / 5);
                const botonZona = document.createElement('button');
                botonZona.type = 'button';
                botonZona.className = `palabras-zona-isla ${configuracion.nivel === zonaMapaPalabrasActual ? 'palabras-zona-isla-activa' : ''} ${desbloqueada ? '' : 'palabras-zona-isla-bloqueada'}`;
                botonZona.disabled = !desbloqueada;
                botonZona.setAttribute('aria-pressed', String(configuracion.nivel === zonaMapaPalabrasActual));
                botonZona.innerHTML = `
                    <span class="palabras-zona-isla-icono" aria-hidden="true">${desbloqueada ? tema.icono : '☁️'}</span>
                    <span class="palabras-zona-isla-info">
                        <strong>${zonasPalabras[configuracion.nivel]}</strong>
                        <small>${!desbloqueada ? 'Completa la región anterior' : completada ? 'Región completada' : `${nivelesCompletados} de ${configuracion.cantidad} niveles`}</small>
                    </span>
                    <span class="palabras-zona-isla-estado" aria-hidden="true">${!desbloqueada ? '🔒' : completada ? '✓' : '›'}</span>
                `;
                if (desbloqueada) botonZona.onclick = () => seleccionarZonaMundosPalabras(configuracion.nivel);
                zonas.appendChild(botonZona);
                inicioZona += configuracion.cantidad;
            });

            const configuracion = configuracionNivelesPalabras.find(item => item.nivel === zonaMapaPalabrasActual);
            const progresoZona = Math.min(configuracion.meta, progreso[configuracion.nivel] || 0);
            const circuloDisponible = Math.floor(progresoZona / 5);
            const totalMundos = Math.ceil(configuracion.cantidad / NIVELES_POR_MUNDO_PALABRAS);
            const mundoActual = Math.min(Math.floor(circuloDisponible / NIVELES_POR_MUNDO_PALABRAS), totalMundos - 1);
            const inicioNivelesZona = indiceGlobalZona.get(configuracion.nivel);
            const ultimoMundoVisible = Math.min(totalMundos - 1, mundoActual + 1);

            for (let indiceMundo = 0; indiceMundo <= ultimoMundoVisible; indiceMundo++) {
                const bloqueado = indiceMundo > mundoActual;
                const completado = indiceMundo < mundoActual || (progresoZona >= configuracion.meta && indiceMundo === mundoActual);
                const insignia = insigniasCaminoPalabras[indiceMundo % insigniasCaminoPalabras.length];
                const nivelInicial = inicioNivelesZona + indiceMundo * NIVELES_POR_MUNDO_PALABRAS + 1;
                const nivelFinal = Math.min(
                    inicioNivelesZona + configuracion.cantidad,
                    nivelInicial + NIVELES_POR_MUNDO_PALABRAS - 1
                );
                const tema = temasMundosPalabras[configuracion.nivel];
                const variante = indiceMundo % tema.iconos.length;
                const iconoIsla = tema.iconos[variante];
                const decoracionIsla = tema.decoraciones[indiceMundo % tema.decoraciones.length];
                const nivelesMundoCompletados = Math.max(0, Math.min(
                    NIVELES_POR_MUNDO_PALABRAS,
                    circuloDisponible - indiceMundo * NIVELES_POR_MUNDO_PALABRAS
                ));
                const mostrarAjolote = !bloqueado && !completado;
                const isla = document.createElement('button');
                isla.type = 'button';
                isla.disabled = bloqueado;
                isla.className = `palabras-isla palabras-isla-${tema.clase} ${bloqueado ? 'palabras-isla-bloqueada' : completado ? 'palabras-isla-completada' : 'palabras-isla-actual'} ${mostrarAjolote ? 'palabras-isla-con-ajolote' : ''}`;
                isla.setAttribute('aria-label', bloqueado
                    ? `Mundo ${indiceMundo + 1}, bloqueado bajo las nubes`
                    : `Abrir mundo ${indiceMundo + 1}, niveles ${nivelInicial} a ${nivelFinal}${completado ? ', completado' : ', en curso'}`);
                isla.innerHTML = `
                    <span class="palabras-isla-arte" aria-hidden="true">
                        <span class="palabras-isla-nube">☁️</span>
                        ${decoracionIsla.map((elemento, indice) => `<span class="palabras-isla-decoracion palabras-isla-decoracion-${indice + 1}">${elemento}</span>`).join('')}
                        ${mostrarAjolote ? '<img class="palabras-ajolote-isla" src="assets/ajolotito.png" alt="">' : `<span class="palabras-isla-icono">${bloqueado ? '🔒' : iconoIsla}</span>`}
                        ${completado ? `<span class="palabras-isla-insignia" aria-label="Insignia ${insignia.nombre}">${insignia.icono}</span>` : ''}
                        <span class="palabras-isla-rocas"></span>
                        <span class="palabras-isla-plataforma"></span>
                    </span>
                    <strong>Mundo ${indiceMundo + 1}</strong>
                    <small>Niveles ${nivelInicial}–${nivelFinal}</small>
                    <span class="palabras-isla-estrellas" aria-hidden="true">${Array.from({ length: NIVELES_POR_MUNDO_PALABRAS }, (_, indice) =>
                        `<span class="${indice < nivelesMundoCompletados ? 'palabras-isla-estrella-completa' : ''}">${indice < nivelesMundoCompletados ? '★' : '☆'}</span>`
                    ).join('')}</span>
                    <span class="palabras-isla-estado">${bloqueado ? '🔒 Termina el mundo anterior' : completado ? `🏅 ${insignia.nombre}` : `${nivelesMundoCompletados} de 10 · ¡Sigue!`}</span>
                `;
                if (!bloqueado) isla.onclick = () => abrirMundoDesdeIslasPalabras(configuracion.nivel, indiceMundo);
                islas.appendChild(isla);
            }
        }

        function seleccionarZonaMundosPalabras(nivel) {
            zonaMapaPalabrasActual = nivel;
            actualizarInterfazNiveles();
        }

        function dibujarCaminoIslasPalabras(contenedor) {
            if (!contenedor) return;
            contenedor.querySelector('.palabras-islas-camino-svg')?.remove();
            const islas = [...contenedor.querySelectorAll('.palabras-isla')];
            const limites = contenedor.getBoundingClientRect();
            if (islas.length < 2 || !limites.width || !limites.height) return;

            const puntos = islas.map(isla => {
                const arte = isla.querySelector('.palabras-isla-arte').getBoundingClientRect();
                return {
                    x: arte.left + arte.width / 2 - limites.left,
                    y: arte.top + arte.height / 2 - limites.top,
                    width: arte.width,
                    height: arte.height
                };
            });
            const puentes = [];
            for (let indice = 1; indice < puntos.length; indice++) {
                const anterior = puntos[indice - 1];
                const actual = puntos[indice];
                const diferenciaX = actual.x - anterior.x;
                const diferenciaY = actual.y - anterior.y;
                const escalaBorde = (punto, ancho, alto) => Math.min(
                    0.42,
                    diferenciaX ? ancho * 0.35 / Math.abs(diferenciaX) : Infinity,
                    diferenciaY ? alto * 0.12 / Math.abs(diferenciaY) : Infinity
                );
                const escalaAnterior = escalaBorde(anterior, anterior.width, anterior.height);
                const escalaActual = escalaBorde(actual, actual.width, actual.height);
                const inicio = {
                    x: anterior.x + diferenciaX * escalaAnterior,
                    y: anterior.y + diferenciaY * escalaAnterior
                };
                const fin = {
                    x: actual.x - diferenciaX * escalaActual,
                    y: actual.y - diferenciaY * escalaActual
                };
                const curvatura = Math.min(14, Math.hypot(diferenciaX, diferenciaY) * 0.07);
                const control1 = {
                    x: inicio.x + diferenciaX / 3,
                    y: inicio.y + diferenciaY / 3 + curvatura
                };
                const control2 = {
                    x: inicio.x + diferenciaX * 2 / 3,
                    y: inicio.y + diferenciaY * 2 / 3 + curvatura
                };
                puentes.push(`M ${inicio.x} ${inicio.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${fin.x} ${fin.y}`);
            }

            const namespace = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(namespace, 'svg');
            svg.classList.add('palabras-islas-camino-svg');
            svg.setAttribute('viewBox', `0 0 ${limites.width} ${limites.height}`);
            svg.setAttribute('aria-hidden', 'true');
            const puente = document.createElementNS(namespace, 'path');
            puente.setAttribute('d', puentes.join(' '));
            puente.setAttribute('class', 'palabras-islas-camino-puente');
            const marcas = document.createElementNS(namespace, 'path');
            marcas.setAttribute('d', puentes.join(' '));
            marcas.setAttribute('class', 'palabras-islas-camino-marcas');
            const lineaPunteada = document.createElementNS(namespace, 'path');
            lineaPunteada.setAttribute('d', puentes.join(' '));
            lineaPunteada.setAttribute('class', 'palabras-islas-camino-puntos');
            svg.append(puente, marcas, lineaPunteada);
            contenedor.prepend(svg);
        }

        function abrirMundoDesdeIslasPalabras(nivel, indiceMundo) {
            zonaMapaPalabrasActual = nivel;
            vistaMundosPalabras = false;
            mundosSeleccionadosPalabras.set(nivel, indiceMundo);
            configuracionNivelesPalabras.forEach(configuracion => {
                estadoCapitulosPalabras.set(configuracion.nivel, configuracion.nivel === nivel);
            });
            actualizarInterfazNiveles();
        }

        function entrarSelectorMundosPalabras() {
            vistaMundosPalabras = true;
            zonaMapaPalabrasActual = null;
            actualizarInterfazNiveles();
        }

        function volverSelectorMundosPalabras() {
            vistaMundosPalabras = true;
            actualizarInterfazNiveles();
        }

        function alternarCapituloPalabras(nivel) {
            const capitulo = document.querySelector(`.palabras-capitulo[data-nivel="${nivel}"]`);
            if (!capitulo) return;
            const abierto = capitulo.querySelector('.palabras-capitulo-toggle').getAttribute('aria-expanded') === 'true';
            estadoCapitulosPalabras.set(nivel, !abierto);
            actualizarInterfazNiveles();
        }

        function dibujarCaminoPalabras(contenedor) {
            const niveles = [...contenedor.querySelectorAll('.palabras-nodo .nodo-nivel')];
            const limites = contenedor.getBoundingClientRect();
            if (niveles.length < 2 || !limites.width || !limites.height) return;
            contenedor.querySelector('.palabras-camino-svg')?.remove();

            const puntos = niveles.map(nivel => {
                const limitesNivel = nivel.getBoundingClientRect();
                return {
                    x: limitesNivel.left + limitesNivel.width / 2 - limites.left,
                    y: limitesNivel.top + limitesNivel.height / 2 - limites.top
                };
            });
            const tensionCamino = 0.23;
            let trazado = `M ${puntos[0].x} ${puntos[0].y}`;
            for (let indice = 1; indice < puntos.length; indice++) {
                const anterior = puntos[indice - 1];
                const actual = puntos[indice];
                const previo = puntos[indice - 2] || anterior;
                const siguiente = puntos[indice + 1] || actual;
                const control1 = {
                    x: anterior.x + (actual.x - previo.x) * tensionCamino,
                    y: anterior.y + (actual.y - previo.y) * tensionCamino
                };
                const control2 = {
                    x: actual.x - (siguiente.x - anterior.x) * tensionCamino,
                    y: actual.y - (siguiente.y - anterior.y) * tensionCamino
                };
                trazado += ` C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${actual.x} ${actual.y}`;
            }

            const namespace = 'http://www.w3.org/2000/svg';
            const svg = document.createElementNS(namespace, 'svg');
            svg.classList.add('palabras-camino-svg');
            svg.setAttribute('viewBox', `0 0 ${limites.width} ${limites.height}`);
            svg.setAttribute('preserveAspectRatio', 'none');
            svg.setAttribute('aria-hidden', 'true');

            [
                { color: '#85643d', ancho: 38 },
                { color: '#f5d67f', ancho: 30 },
                { color: '#fff0bd', ancho: 2, guiones: '2 12' }
            ].forEach(estilo => {
                const camino = document.createElementNS(namespace, 'path');
                camino.setAttribute('d', trazado);
                camino.setAttribute('fill', 'none');
                camino.setAttribute('stroke', estilo.color);
                camino.setAttribute('stroke-width', estilo.ancho);
                camino.setAttribute('stroke-linecap', 'round');
                camino.setAttribute('stroke-linejoin', 'round');
                if (estilo.guiones) camino.setAttribute('stroke-dasharray', estilo.guiones);
                svg.appendChild(camino);
            });

            contenedor.prepend(svg);
            const trazadoMovimiento = svg.querySelector('path');

            const indiceActivo = niveles.findIndex(nivel => nivel.classList.contains('nodo-activo'));
            const indiceDestino = indiceActivo < 0 ? niveles.length - 1 : indiceActivo;
            const nodoDestino = niveles[indiceDestino];
            const posicionDeNivel = nivel => {
                const limitesNivel = nivel.getBoundingClientRect();
                const centroX = limitesNivel.left + limitesNivel.width / 2 - limites.left;
                return {
                    left: centroX,
                    top: limitesNivel.top - limites.top
                };
            };
            const destino = posicionDeNivel(nodoDestino);
            let ajolote = contenedor.querySelector('.palabras-ajolote-camino');
            if (!ajolote) {
                ajolote = document.createElement('img');
                ajolote.className = 'palabras-ajolote-camino';
                ajolote.src = 'assets/ajolotito.png';
                ajolote.alt = '';
                ajolote.draggable = false;
                contenedor.appendChild(ajolote);
            }

            const capitulo = contenedor.closest('.palabras-capitulo');
            const mismoMundo = nivelAnteriorAjolote !== null &&
                zonaAnteriorAjolote === capitulo?.dataset.nivel &&
                mundoAnteriorAjolote === Number(contenedor.dataset.mundo) &&
                nivelAnteriorAjolote < indiceDestino;
            if (animacionAjolotePalabras !== null) {
                cancelAnimationFrame(animacionAjolotePalabras);
                animacionAjolotePalabras = null;
            }
            ajolote.classList.remove('palabras-ajolote-caminando');
            if (mismoMundo) {
                const inicio = posicionDeNivel(niveles[nivelAnteriorAjolote]);
                ajolote.style.left = `${inicio.left}px`;
                ajolote.style.top = `${inicio.top}px`;
                void ajolote.offsetWidth;
                const inicioEnCamino = {
                    x: inicio.left,
                    y: inicio.top + niveles[nivelAnteriorAjolote].getBoundingClientRect().height / 2
                };
                const destinoEnCamino = {
                    x: destino.left,
                    y: destino.top + nodoDestino.getBoundingClientRect().height / 2
                };
                const longitudTotal = trazadoMovimiento.getTotalLength();
                const encontrarLongitud = punto => {
                    const intervalos = Math.max(1, Math.ceil(longitudTotal / 2));
                    let longitudMasCercana = 0;
                    let distanciaMasCercana = Infinity;
                    for (let intervalo = 0; intervalo <= intervalos; intervalo++) {
                        const longitud = longitudTotal * intervalo / intervalos;
                        const puntoCamino = trazadoMovimiento.getPointAtLength(longitud);
                        const distancia = (puntoCamino.x - punto.x) ** 2 + (puntoCamino.y - punto.y) ** 2;
                        if (distancia < distanciaMasCercana) {
                            distanciaMasCercana = distancia;
                            longitudMasCercana = longitud;
                        }
                    }
                    return longitudMasCercana;
                };
                const longitudInicio = encontrarLongitud(inicioEnCamino);
                const longitudDestino = encontrarLongitud(destinoEnCamino);
                if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    ajolote.style.left = `${destino.left}px`;
                    ajolote.style.top = `${destino.top}px`;
                } else {
                    ajolote.classList.add('palabras-ajolote-caminando');
                    let tiempoInicio = null;
                    const recorrerCamino = tiempoActual => {
                        if (tiempoInicio === null) tiempoInicio = tiempoActual;
                        const avance = Math.min((tiempoActual - tiempoInicio) / 900, 1);
                        const avanceSuavizado = avance < 0.5
                            ? 4 * avance ** 3
                            : 1 - Math.pow(-2 * avance + 2, 3) / 2;
                        const longitudActual = longitudInicio + (longitudDestino - longitudInicio) * avanceSuavizado;
                        const puntoActual = trazadoMovimiento.getPointAtLength(longitudActual);
                        ajolote.style.left = `${puntoActual.x}px`;
                        ajolote.style.top = `${puntoActual.y - nodoDestino.getBoundingClientRect().height / 2}px`;
                        if (avance < 1) {
                            animacionAjolotePalabras = requestAnimationFrame(recorrerCamino);
                            return;
                        }
                        ajolote.style.left = `${destino.left}px`;
                        ajolote.style.top = `${destino.top}px`;
                        ajolote.classList.remove('palabras-ajolote-caminando');
                        animacionAjolotePalabras = null;
                    };
                    animacionAjolotePalabras = requestAnimationFrame(recorrerCamino);
                }
            } else {
                ajolote.style.left = `${destino.left}px`;
                ajolote.style.top = `${destino.top}px`;
            }
            nivelAnteriorAjolote = null;
            mundoAnteriorAjolote = null;
            zonaAnteriorAjolote = null;
        }

        function actualizarProgresoVisiblePalabras(progreso) {
            const nivelesCompletados = configuracionNivelesPalabras.map(configuracion =>
                Math.min(configuracion.meta, progreso[configuracion.nivel] || 0)
            );
            const totalCompletado = nivelesCompletados.reduce((total, cantidad) => total + cantidad, 0);
            const totalNiveles = configuracionNivelesPalabras.reduce((total, configuracion) => total + configuracion.cantidad, 0);
            const totalMeta = configuracionNivelesPalabras.reduce((total, configuracion) => total + configuracion.meta, 0);
            document.getElementById('progreso-curso-resumen').innerText = `${Math.floor(totalCompletado / 5).toLocaleString('es-MX')} de ${totalNiveles} niveles`;
            document.getElementById('progreso-curso-barra').style.width = `${Math.round((totalCompletado / totalMeta) * 100)}%`;
            const capitulo = document.querySelector(`.palabras-capitulo[data-nivel="${nivelSeleccionadoActual}"]`);
            if (capitulo) {
                const progresoNivel = nivelesCompletados[configuracionNivelesPalabras.findIndex(item => item.nivel === nivelSeleccionadoActual)];
                const unidad = obtenerUnidadNivelPalabras(nivelSeleccionadoActual);
                const configuracionCapitulo = configuracionNivelesPalabras.find(item => item.nivel === nivelSeleccionadoActual);
                capitulo.querySelector('.ruta-capitulo-progreso').innerText = `${Math.floor(progresoNivel / 5).toLocaleString('es-MX')} / ${configuracionCapitulo.cantidad} niveles`;
                const indiceLeccion = leccionesPalabras.indexOf(leccionPalabrasActual);
                const nodosMundo = capitulo.querySelector('.palabras-capitulo-nodos');
                const mundoVisible = nodosMundo ? Number(nodosMundo.dataset.mundo) : -1;
                const inicioZona = leccionesPalabras.findIndex(item => item.nivel === nivelSeleccionadoActual);
                const indiceNodoMundo = (indiceLeccion - inicioZona) - (mundoVisible * NIVELES_POR_MUNDO_PALABRAS);
                const nodoActual = indiceNodoMundo >= 0
                    ? capitulo.querySelectorAll('.palabras-nodo')[indiceNodoMundo]
                    : null;
                if (nodoActual && progresoNivel % 5 !== 0) {
                    nodoActual.querySelector('.nodo-detalle').innerText = `${progresoNivel % 5} de 5 ${unidad}`;
                }
            }
        }

        async function seleccionarNivelPalabras(nivel, indiceLeccion) {
            const progreso = await obtenerProgresoAlumno();
            const leccion = leccionesPalabras[indiceLeccion];
            if (!leccion || leccion.nivel !== nivel) return mostrarAlerta('No se pudo abrir esta lección. Vuelve al camino e inténtalo de nuevo.', 'error');
            const configuracion = configuracionNivelesPalabras.find(item => item.nivel === nivel);
            const indiceNivel = leccionesPalabras.slice(0, indiceLeccion).filter(item => item.nivel === nivel).length;
            const progresoNivel = Math.min(configuracion.meta, progreso[nivel] || 0);
            const indiceDisponible = Math.floor(progresoNivel / 5);
            const indiceAnterior = configuracionNivelesPalabras.findIndex(item => item.nivel === nivel) - 1;
            if (indiceAnterior >= 0 && (progreso[configuracionNivelesPalabras[indiceAnterior].nivel] || 0) < configuracionNivelesPalabras[indiceAnterior].meta) {
                return mostrarAlerta(`🔒 Completa los ${configuracionNivelesPalabras[indiceAnterior].cantidad} niveles de la región anterior para desbloquear esta.`, 'error');
            }
            const esRepaso = indiceNivel < indiceDisponible; 
            if (!esRepaso && (indiceNivel !== indiceDisponible || progresoNivel >= configuracion.meta)) {
                return mostrarAlerta('Completa los cinco elementos del círculo disponible para continuar.', 'error');
            }

            nivelSeleccionadoActual = nivel;
            leccionPalabrasActual = leccion;
            modoRepasoPalabras = esRepaso;
            const estadoLeccion = esRepaso
                ? { creditosPrevios: 0, palabras: new Set() }
                : cargarProgresoLeccionPalabras(leccion, progresoNivel % 5);
            palabrasLeccionCompletadas = estadoLeccion.palabras;
            progresoLeccionPalabrasInicial = estadoLeccion.creditosPrevios;
            palabrasNecesariasParaCompletar = 5 - progresoLeccionPalabrasInicial;
            document.getElementById('practica-palabras-titulo').innerText = `${leccion.titulo} · ${obtenerUnidadNivelPalabras(nivel)}${esRepaso ? ' · Repaso' : ''}`;
            document.getElementById('practica-completada').classList.add('oculta');
            cargarPalabrasRefuerzo(leccion, progresoLeccionPalabrasInicial, palabrasLeccionCompletadas);
            actualizarProgresoVisiblePalabras(progreso);
            document.getElementById('ruta-palabras').classList.add('oculta');
            document.getElementById('selector-mundos-palabras').classList.add('oculta');
            document.getElementById('practica-palabras').classList.remove('oculta');
        }

        function cargarPalabrasRefuerzo(leccion, progresoInicial, palabrasCompletadas = new Set()) {
            const contenedor = document.getElementById('lista-palabras-contenedor');
            contenedor.innerHTML = '';
            const unidad = obtenerUnidadNivelPalabras(leccion.nivel);
            document.getElementById('practica-palabras-progreso').innerText = `${Math.min(5, progresoInicial + palabrasCompletadas.size)} de ${leccion.palabras.length} ${unidad}`;
            leccion.palabras.forEach((palabra, indice) => {
                const completada = palabrasCompletadas.has(palabra);
                const tarjeta = document.createElement('div');
                tarjeta.className = `tarjeta-palabra ${completada ? 'palabra-correcta' : ''}`;
                tarjeta.id = `tarjeta-palabra-${indice}`;
                tarjeta.innerHTML = `
                        <span class="tarjeta-palabra-numero">${String(indice + 1).padStart(2, '0')}</span>
                        <h3>${palabra}</h3>
                        <button class="btn-primario" ${completada ? 'disabled' : ''} onclick="abrirModalPalabraVoz('${escaparHTML(palabra).replace(/'/g, '&#39;')}')">${completada ? '✓ ¡Muy bien!' : '🎤 Pronunciar'}</button>
                `;
                contenedor.appendChild(tarjeta);
                hacerHablable(tarjeta.querySelector('h3'), () => palabra);
            });
        }

        function irSiguienteNivelPalabras() {
            const indiceSiguiente = leccionesPalabras.indexOf(leccionPalabrasActual) + 1;
            const siguiente = leccionesPalabras[indiceSiguiente];
            if (!siguiente) return volverRutaPalabras();
            nivelAnteriorAjolote = null;
            mundoAnteriorAjolote = null;
            zonaAnteriorAjolote = null;
            window.scrollTo(0, 0);
            seleccionarNivelPalabras(siguiente.nivel, indiceSiguiente);
        }

        function volverRutaPalabras() {
            document.getElementById('practica-palabras').classList.add('oculta');
            document.getElementById('selector-mundos-palabras').classList.add('oculta');
            document.getElementById('ruta-palabras').classList.remove('oculta');
            document.querySelectorAll('.palabras-capitulo-abierto .palabras-capitulo-nodos').forEach(dibujarCaminoPalabras);
        }

        function abrirModalPalabraVoz(palabra) {
            modoClinica = false;
            palabraObjetivoActual = palabra;
            const palabraUI = document.getElementById('palabra-objetivo-ui');
            palabraUI.innerText = palabra;
            if (!palabraUI.dataset.hablable) { palabraUI.dataset.hablable = '1'; hacerHablable(palabraUI, () => palabraObjetivoActual, detenerMicroModal); }
            document.getElementById('modal-palabra-estado').innerText = "Toca «Hablar» y dila en voz alta.";
            document.getElementById('modal-palabra-voz').classList.remove('oculta');
            window.Companero?.ponerPose('leyendo');
        }

        function abrirModalPalabraVozClinica(palabra, indice) {
            modoClinica = true;
            indiceClinicaActual = indice;
            palabraObjetivoActual = palabra;
            const palabraUI = document.getElementById('palabra-objetivo-ui');
            palabraUI.innerText = palabra;
            if (!palabraUI.dataset.hablable) { palabraUI.dataset.hablable = '1'; hacerHablable(palabraUI, () => palabraObjetivoActual, detenerMicroModal); }
            document.getElementById('modal-palabra-estado').innerText = "Toca «Hablar» y dila en voz alta.";
            document.getElementById('modal-palabra-voz').classList.remove('oculta');
            window.Companero?.ponerPose('leyendo');
        }

        function cerrarModalPalabra() {
            sesionPalabraId++;
            const reconocimientoActivo = reconocimientoVoz;
            reconocimientoVoz = null;
            if (reconocimientoActivo) { try { reconocimientoActivo.stop(); } catch(e) {} }
            document.getElementById('modal-palabra-voz').classList.add('oculta');
        }

        function iniciarMicropalabra() {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const problemaVoz = diagnosticarVoz();
            if (problemaVoz) {
                document.getElementById('modal-palabra-estado').innerHTML = "<span style='color: #EF4444; font-weight: bold;'>" + problemaVoz + "</span>";
                return;
            }
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            if (reconocimientoVoz) { try { reconocimientoVoz.abort(); } catch(e) {} }

            const miId = ++sesionPalabraId;
            const estado = document.getElementById('modal-palabra-estado');
            let resuelto = false;
            let reintentos = 0;

            const alCorrecto = async () => {
                document.getElementById('modal-palabra-estado').innerHTML = "<span style='color: #10B981; font-weight: bold;'>🎉 ¡Correcto!</span>";
                window.Companero?.decir('feliz', ['¡Correcto! 🎉', '¡Muy bien!', '¡Perfecto!', '¡Eso es!'][Math.floor(Math.random() * 4)]);
                
                if (modoClinica) {
                    await removerErrorPalabra(palabraObjetivoActual);
                    const tarjeta = document.getElementById(`tarjeta-clinica-${indiceClinicaActual}`);
                    if (tarjeta) {
                        tarjeta.classList.add('palabra-correcta');
                        const boton = tarjeta.querySelector('button');
                        boton.disabled = true;
                        boton.innerText = '✓ ¡Superada!';
                        boton.style.backgroundColor = '#64748B';
                        boton.style.boxShadow = 'none';
                    }
                    setTimeout(() => { cerrarModalPalabra(); }, 1000);
                    return; 
                }

                const palabraNueva = !palabrasLeccionCompletadas.has(palabraObjetivoActual);
                palabrasLeccionCompletadas.add(palabraObjetivoActual);
                if (palabraNueva && !modoRepasoPalabras) guardarProgresoLeccionPalabras(leccionPalabrasActual);
                const indicePalabra = leccionPalabrasActual.palabras.indexOf(palabraObjetivoActual);
                const tarjeta = document.getElementById(`tarjeta-palabra-${indicePalabra}`);
                if (tarjeta) {
                    tarjeta.classList.add('palabra-correcta');
                    const boton = tarjeta.querySelector('button');
                    boton.disabled = true;
                    boton.innerText = '✓ ¡Muy bien!';
                }
                let progresoActual = await obtenerProgresoAlumno();
                if (palabraNueva) {
                    await registrarPracticaParaRacha();
                }
                if (palabraNueva && !modoRepasoPalabras) { 
                    const progresoNivel = progresoActual[nivelSeleccionadoActual] || 0;
                    const limiteCirculoActual = progresoNivel - (progresoNivel % 5) + 5;
                    progresoActual[nivelSeleccionadoActual] = Math.min(progresoNivel + 1, limiteCirculoActual);
                    await guardarProgresoAlumno(progresoActual);
                    const configuracionNivel = configuracionNivelesPalabras.find(item => item.nivel === nivelSeleccionadoActual);
                    const circulosCompletados = Math.floor(progresoActual[nivelSeleccionadoActual] / 5);
                    if (configuracionNivel && circulosCompletados % NIVELES_POR_MUNDO_PALABRAS === 0) {
                        const totalMundos = Math.ceil(configuracionNivel.cantidad / NIVELES_POR_MUNDO_PALABRAS);
                        mundosSeleccionadosPalabras.set(
                            nivelSeleccionadoActual,
                            Math.min(Math.floor(circulosCompletados / NIVELES_POR_MUNDO_PALABRAS), totalMundos - 1)
                        );
                    }
                }
                const totalPalabrasCompletadas = Math.min(5, progresoLeccionPalabrasInicial + palabrasLeccionCompletadas.size);
                const unidad = obtenerUnidadNivelPalabras(nivelSeleccionadoActual);
                document.getElementById('practica-palabras-progreso').innerText = `${totalPalabrasCompletadas} de ${leccionPalabrasActual.palabras.length} ${unidad}`;
                if (palabrasLeccionCompletadas.size >= palabrasNecesariasParaCompletar) {
                    if (!modoRepasoPalabras) {
                        const indiceLeccionAjolote = leccionesPalabras.indexOf(leccionPalabrasActual);
                        if (indiceLeccionAjolote >= 0) {
                            const indiceEnZona = indiceLeccionAjolote - leccionesPalabras.findIndex(item => item.nivel === leccionPalabrasActual.nivel);
                            nivelAnteriorAjolote = indiceEnZona % NIVELES_POR_MUNDO_PALABRAS;
                            mundoAnteriorAjolote = Math.floor(indiceEnZona / NIVELES_POR_MUNDO_PALABRAS);
                            zonaAnteriorAjolote = leccionPalabrasActual.nivel;
                        }
                    }
                    document.getElementById('practica-completada').classList.remove('oculta');
                    const textoFin = document.querySelector('#practica-completada strong');
                    if (textoFin) textoFin.innerText = modoRepasoPalabras ? '¡Repaso completado!' : '¡Nivel completado! 🏆';
                    const indiceSiguiente = leccionesPalabras.indexOf(leccionPalabrasActual) + 1;
                    document.getElementById('btn-siguiente-palabras').classList.toggle('oculta',
                        modoRepasoPalabras || indiceSiguiente <= 0 || indiceSiguiente >= leccionesPalabras.length);
                    setTimeout(() => {
                        window.Companero?.decir('feliz', '¡Nivel completado! ¿Vamos por el siguiente?');
                        window.Companero?.lanzarConfeti();
                        document.getElementById('practica-completada').scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 1050);
                    document.querySelectorAll('#lista-palabras-contenedor button').forEach(button => { button.disabled = true; });
                }
                setTimeout(() => {
                    cerrarModalPalabra();
                    if (palabrasLeccionCompletadas.size >= palabrasNecesariasParaCompletar) {
                        actualizarInterfazNiveles(true);
                    } else {
                        actualizarProgresoVisiblePalabras(progresoActual);
                    }
                }, 1000);
            };

            const escuchar = () => {
                const rec = new SpeechRecognition();
                reconocimientoVoz = rec;
                rec.lang = 'es-MX';
                rec.continuous = false;
                rec.interimResults = false; // CAMBIADO a false para evitar saturación en móviles
                rec.maxAlternatives = 10;   
                rec.onaudiostart = () => logDebug("1. Canal de audio abierto");
                rec.onsoundstart = () => logDebug("2. Hardware detectó ruido/sonido");
                rec.onspeechstart = () => logDebug("3. Motor detectó voz humana");
                rec.onspeechend = () => logDebug("4. El usuario dejó de hablar");
                rec.onnomatch = () => logDebug("❌ ERROR: Sonido detectado pero no se entendió (onnomatch)");
                let ultimoTexto = "";
                let ultimasAlternativas = [];
                let ultimoError = "";
                const inicioIntento = Date.now();
                const objetivoLimpio = limpiarTexto(palabraObjetivoActual);
                // Big Data: un evento crudo por intento (lo que entendió el motor de voz, tal cual)
                const publicarIntento = correcto => {
                    const idAlumno = sessionStorage.getItem('id_alumno_activo');
                    if (!idAlumno) return;
                    window.Telemetria?.publicar('practica_palabra', {
                        id_alumno: idAlumno,
                        modulo: modoClinica ? 'clinica' : 'practica',
                        palabra_objetivo: palabraObjetivoActual,
                        transcripcion: ultimoTexto || null,
                        alternativas: ultimasAlternativas.slice(0, 3),
                        correcto,
                        ms_respuesta: Date.now() - inicioIntento,
                        error_voz: ultimoError || null
                    });
                };
                // una vocal sola dura muy poco y el motor la descarta como ruido: hay que alargarla
                estado.innerText = objetivoLimpio.length === 1
                    ? `🎤 Te escucho… alarga el sonido: «${objetivoLimpio.repeat(4)}»`
                    : "🎤 Te escucho… ¡dila ahora!";
                if (reintentos === 0) window.Companero?.decir('leyendo', 'Te escucho… 👂', { duracion: 0 });

                rec.onresult = function(event) {
                    if (miId !== sesionPalabraId || resuelto) return;
                    logDebug("✅ RESULTADO RECIBIDO");
                    const resultado = event.results[event.results.length - 1];
                    ultimoTexto = resultado[0].transcript;
                    ultimasAlternativas = Array.from(resultado).map(alt => alt.transcript);
                    if (Array.from(resultado).some(alt => esPalabraCorrecta(alt.transcript, palabraObjetivoActual))) {
                        resuelto = true;
                        try { rec.stop(); } catch(e) {}
                        publicarIntento(true);
                        alCorrecto();
                    }
                };
                rec.onerror = function(event) {
                    if (miId !== sesionPalabraId || resuelto) return;
                    logDebug("❌ ERROR CRUDO: " + event.error);
                    if (event.error === 'not-allowed') {
                        resuelto = true;
                        estado.innerHTML = "<span style='color: #EF4444; font-weight: bold;'>🚫 Activa el permiso del micrófono en el navegador.</span>";
                    } else if (event.error === 'service-not-allowed' || event.error === 'language-not-supported' || (event.error === 'network' && navigator.onLine)) {
                        resuelto = true;
                        estado.innerHTML = "<span style='color: #EF4444; font-weight: bold;'>" + MENSAJE_SERVICIO_VOZ + "</span>";
                    } else if (event.error === 'network') {
                        resuelto = true;
                        estado.innerHTML = "<span style='color: #EF4444; font-weight: bold;'>📶 Sin internet. Revisa la conexión.</span>";
                    } else if (event.error === 'audio-capture') {
                        resuelto = true;
                        estado.innerHTML = "<span style='color: #EF4444; font-weight: bold;'>🎙️ No encuentro un micrófono. Revisa que esté conectado y permitido.</span>";
                    } else {
                        ultimoError = event.error; // por ejemplo "no-speech": el motor no detectó voz
                    }
                };
                rec.onend = function() {
                    if (reconocimientoVoz === rec) reconocimientoVoz = null;
                    if (miId !== sesionPalabraId || resuelto) return;
                    if (!ultimoTexto && reintentos < 2) {
                        reintentos++;
                        setTimeout(() => {
                            if (miId === sesionPalabraId && !resuelto) escuchar();
                        }, 350 * reintentos);
                        return;
                    }
                    publicarIntento(false);
                    
                    if (!modoClinica && objetivoLimpio.length >= LETRAS_MINIMAS_CLINICA) {
                        // Se registra igual si el motor no entendió la voz o si escuchó otra palabra.
                        // Así la Clínica usa el mismo criterio que el módulo de lectura.
                        void registrarErrorPalabra(palabraObjetivoActual);
                    }

                    console.log('[voz] objetivo:', palabraObjetivoActual, '| alternativas:', ultimasAlternativas, '| error:', ultimoError || 'ninguno');
                    const escuchado = [...new Set(ultimasAlternativas.slice(0, 3))].map(a => `"${escaparHTML(a)}"`).join(' · ');
                    if (ultimoTexto) window.Companero?.decir('triste', '¡Casi! Escúchala 🔊 y prueba otra vez.');
                    else window.Companero?.decir('pensando', 'No te escuché bien. ¿Hablas un poquito más fuerte?');
                    estado.innerHTML = ultimoTexto
                        ? `<span style='color: #EF4444; font-weight: bold;'>Escuché ${escuchado}. ¡Inténtalo otra vez!</span>`
                        : (Date.now() - inicioIntento < 1500 // se cerró al instante: el motor no está funcionando en este dispositivo
                            ? `<span style='color: #EF4444; font-weight: bold;'>${MENSAJE_SERVICIO_VOZ}</span>`
                            : `<span style='color: #EF4444; font-weight: bold;'>🤔 No te escuché${ultimoError ? ' (' + escaparHTML(ultimoError) + ')' : ''}. Acércate al micrófono, habla un poco más fuerte e inténtalo de nuevo.</span>`);
                };
                try {
                    rec.start();
                } catch (error) {
                    ultimoError = error.name || 'start-failed';
                    console.error('[Palabras] No se pudo iniciar el reconocimiento de voz:', error);
                    if (reintentos < 2 && miId === sesionPalabraId && !resuelto) {
                        reintentos++;
                        setTimeout(() => {
                            if (miId === sesionPalabraId && !resuelto) escuchar();
                        }, 350 * reintentos);
                        return;
                    }
                    resuelto = true;
                    estado.innerHTML = `<span style='color: #EF4444; font-weight: bold;'>No pude activar el micrófono. Cierra y vuelve a abrir el intento. (${escaparHTML(ultimoError)})</span>`;
                }
            };
            escuchar();
        }
