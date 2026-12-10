// =====================================================================
// CONTENIDO POR GRADO ESCOLAR
// Cada grado (1° a 6°) tiene sus propias frases, cuentos y palabras.
// Al entrar, ajustarLecturasAlGrado() y ajustarPalabrasAlGrado() arman el camino del grado del alumno.
// Si el maestro cambia el grado, el alumno empieza el camino del nuevo grado.
// =====================================================================

        // ---------------- LECTURA ----------------
        // Bosque: frases del grado · Pradera: 4 cuentos del grado · Montaña: otros 4 cuentos del grado
        const configuracionLecturas = [
            { nivel: 'facil', nombre: 'Frases', cantidad: 40, frases: 200 },
            { nivel: 'medio', nombre: 'Cuentos', cantidad: 12, frases: 60 },
            { nivel: 'avanzado', nombre: 'Más cuentos', cantidad: 12, frases: 60 }
        ];
        const PRECISION_MINIMA_LECTURA = 99;

        // Niveles de frases (Bosque) por grado: los grados altos llegan rápido a los cuentos.
        const NIVELES_BOSQUE_POR_GRADO = { 1: 40, 2: 40, 3: 15, 4: 15, 5: 5, 6: 5 };
        // Cada cuento se lee 3 veces a lo largo de su región (4 cuentos × 3 = 12 niveles).
        const CUENTOS_POR_REGION = 4;

        // Frases del Bosque: un personaje por nivel y 25 acciones distintas por grado.
        // Cada grado tiene frases más largas que el anterior.
        const FRASES_POR_GRADO = {
            1: { // 3 a 5 palabras, sílabas sencillas
                sujetos: ['Ana', 'Leo', 'Mi mamá', 'Mi papá', 'La niña', 'El niño', 'Lalo', 'Susi'],
                acciones: ['ve la luna', 'come una pera', 'toma su sopa', 'pinta la mesa', 'lava la taza',
                    'mira el sol', 'ama a su gato', 'usa la pala', 'sube a la loma', 'pide un dulce',
                    'tiene un pato', 'lee un libro', 'bebe su leche', 'salta la cuerda', 'toca el tambor',
                    'pela la papa', 'oye a la vaca', 'sopla la vela', 'dibuja una casa', 'patea la pelota',
                    'abre la puerta', 'pasea al perro', 'busca su oso', 'riega la flor', 'canta una canción']
            },
            2: { // 5 a 7 palabras
                sujetos: ['Mi hermana', 'El abuelo', 'La maestra', 'Mi amigo Beto', 'La vecina', 'Mi primo', 'Valeria', 'Diego'],
                acciones: ['riega las plantas del jardín', 'prepara una rica limonada', 'juega fútbol en el parque',
                    'lleva flores a la escuela', 'barre el patio de la casa', 'pinta un dibujo muy bonito',
                    'busca conchas en la playa', 'cuida a los pollitos', 'compra pan en la tienda',
                    'escribe una carta larga', 'arma un rompecabezas grande', 'lava los platos después de comer',
                    'lee cuentos antes de dormir', 'pasea en bicicleta por la calle', 'canta con la guitarra',
                    'planta un árbol pequeño', 'guarda sus juguetes en la caja', 'visita a la abuela',
                    'alimenta a los peces', 'dibuja un dragón verde', 'corre muy rápido en la pista',
                    'hace la tarea en la mesa', 'prepara la mochila temprano', 'sube las escaleras despacio',
                    'toma agua cuando tiene sed']
            },
            3: { // 7 a 10 palabras
                sujetos: ['La doctora Elena', 'Mi tío Roberto', 'El grupo de tercero', 'La bibliotecaria',
                    'Mi compañera Sofía', 'El cartero', 'Mi hermano mayor', 'La familia Pérez'],
                acciones: ['visita el museo de la ciudad con entusiasmo', 'organiza los libros por colores y tamaños',
                    'prepara tortillas de maíz para el desayuno', 'observa las hormigas que caminan en fila',
                    'construye una casita para los pájaros', 'recoge la basura del parque los sábados',
                    'aprende a tocar la flauta en la escuela', 'cuenta historias de miedo junto a la fogata',
                    'viaja en tren hasta la montaña', 'cultiva chiles y jitomates en el huerto',
                    'participa en el festival de primavera', 'camina por el bosque buscando piñas',
                    'dibuja un mapa del barrio con muchos detalles', 'escribe un poema para el día de las madres',
                    'colecciona estampas de animales de México', 'reparte cartas en todas las casas',
                    'practica natación tres veces por semana', 'vende elotes en la plaza del pueblo',
                    'descubre fósiles en una cueva antigua', 'repara la bicicleta con mucha paciencia',
                    'explica el ciclo del agua en el pizarrón', 'celebra su cumpleaños con un pastel de chocolate',
                    'ayuda a cruzar la calle a los niños', 'toma fotografías de las mariposas',
                    'decora el salón con papel picado']
            },
            4: { // 9 a 12 palabras
                sujetos: ['La científica Mariana', 'El guardabosques del parque', 'Nuestra maestra de cuarto', 'Mi abuelo Ernesto',
                    'La capitana del equipo', 'El explorador valiente', 'Mi vecina Guadalupe', 'El alcalde del pueblo'],
                acciones: ['investiga por qué los volcanes expulsan lava y ceniza', 'protege a los venados que viven en el bosque',
                    'explica cómo funcionan los imanes con ejemplos sencillos', 'cuenta leyendas antiguas mientras preparamos chocolate caliente',
                    'entrena todos los días para ganar el campeonato', 'recorre las montañas con un mapa y una brújula',
                    'siembra girasoles enormes junto a la ventana de su casa', 'inaugura una biblioteca nueva en la plaza principal',
                    'registra la temperatura del agua en una libreta', 'construye un telescopio con tubos de cartón y lupas',
                    'organiza una carrera para reunir fondos para la escuela', 'descubre huellas de dinosaurio en una roca del río',
                    'enseña a los niños a reciclar papel y plástico', 'prepara un pastel de tres leches para la fiesta',
                    'navega en una canoa por los canales de Xochimilco', 'fotografía aves migratorias que llegan en invierno',
                    'escribe una carta al periódico sobre el cuidado del agua', 'resuelve problemas de matemáticas con mucha rapidez',
                    'pinta un mural lleno de animales y plantas', 'visita las pirámides de Teotihuacan durante las vacaciones',
                    'arregla el reloj antiguo de la torre del pueblo', 'conversa con los vecinos sobre cómo cuidar el parque',
                    'estudia las estrellas desde la azotea cada noche', 'colecciona piedras de colores de distintos ríos',
                    'dirige el coro de la escuela en el festival']
            },
            5: { // 11 a 15 palabras
                sujetos: ['La arqueóloga que trabaja en Palenque', 'El piloto del avión de rescate', 'Nuestro equipo de ciencias',
                    'La presidenta del comité escolar', 'Mi prima que estudia biología', 'El investigador del museo',
                    'La campeona estatal de ajedrez', 'El cocinero del restaurante del pueblo'],
                acciones: ['descubre una vasija antigua decorada con figuras de jaguares', 'recorre la sierra buscando plantas medicinales poco conocidas',
                    'presenta un experimento sobre la energía solar en la feria', 'propone sembrar árboles alrededor de toda la escuela',
                    'explica cómo las abejas ayudan a polinizar las flores', 'restaura con cuidado una pintura que tiene muchos siglos',
                    'analiza con paciencia cada problema antes de responder', 'prepara un mole tradicional con más de veinte ingredientes',
                    'registra en una bitácora todo lo que observa durante el viaje', 'convence a sus compañeros de ahorrar agua en los baños',
                    'estudia el comportamiento de las mariposas monarca en invierno', 'organiza una exposición de fotografías sobre la contaminación del río',
                    'enseña a los visitantes cómo vivían los antiguos mayas', 'calcula la distancia exacta entre dos ciudades en el mapa',
                    'construye un circuito eléctrico que enciende tres focos', 'escribe un artículo sobre las especies en peligro de extinción',
                    'compara el tamaño de los planetas con frutas de diferentes tamaños', 'recibe un premio por su investigación sobre los ajolotes',
                    'participa en un concurso nacional de oratoria con un gran discurso', 'diseña un jardín vertical para la pared de la biblioteca',
                    'clasifica rocas volcánicas según su color y su textura', 'visita una cueva llena de estalactitas y estalagmitas',
                    'explica la importancia de los manglares para las costas', 'traduce un cuento del náhuatl al español con ayuda del diccionario',
                    'resuelve un acertijo matemático que nadie había podido resolver']
            },
            6: { // 13 a 17 palabras
                sujetos: ['El equipo de investigadores de la universidad', 'La directora del observatorio astronómico',
                    'Un grupo de estudiantes de sexto grado', 'La guía del museo de antropología', 'El biólogo marino del puerto',
                    'La periodista científica del noticiero', 'Mi hermana que estudia ingeniería', 'El profesor de historia de la secundaria'],
                acciones: ['presenta sus descubrimientos sobre el cambio climático ante una gran audiencia', 'explica por qué la Luna cambia de forma a lo largo del mes',
                    'analiza muestras de agua para saber si el río está contaminado', 'describe cómo los mexicas construyeron Tenochtitlan sobre un lago',
                    'organiza una campaña para proteger a las tortugas marinas de la costa', 'compara los fósiles encontrados con los esqueletos de animales actuales',
                    'calcula cuánta energía produce un panel solar durante un día nublado', 'investiga cómo los murciélagos usan el eco para orientarse en la oscuridad',
                    'redacta un informe detallado sobre la biodiversidad de la selva Lacandona', 'demuestra con un experimento que el aire ocupa un lugar en el espacio',
                    'reconstruye la historia de un pueblo a partir de documentos antiguos', 'observa a través del telescopio los anillos de Saturno y sus lunas',
                    'propone soluciones creativas para reducir la basura plástica en las escuelas', 'explica cómo los volcanes transforman el paisaje a lo largo de los siglos',
                    'registra el canto de las ballenas jorobadas con micrófonos submarinos', 'estudia la migración de las mariposas monarca desde Canadá hasta Michoacán',
                    'descifra los glifos mayas grabados en una estela de piedra', 'diseña un prototipo de robot capaz de clasificar residuos reciclables',
                    'argumenta con datos por qué debemos cuidar los bosques de nuestro país', 'describe el recorrido de los alimentos a través del sistema digestivo',
                    'investiga las causas de los terremotos y cómo prevenir sus daños', 'presenta una maqueta del sistema solar con las distancias a escala',
                    'explica cómo la fotosíntesis permite que las plantas produzcan oxígeno', 'entrevista a personas mayores para conocer las tradiciones de su comunidad',
                    'compara diferentes fuentes de información antes de escribir sus conclusiones']
            }
        };

        let gradoLecturasActual = 1;

        function gradoContenido(grado) {
            const g = Number(grado);
            return Number.isInteger(g) && g >= 1 && g <= 6 ? g : 1;
        }

        // Un personaje distinto en cada nivel; sus 5 frases son 5 acciones distintas (sin repetir en todo el grado).
        function frasesDelGrado(grado, cantidad) {
            const { sujetos, acciones } = FRASES_POR_GRADO[gradoContenido(grado)];
            return Array.from({ length: cantidad }, (_, indice) =>
                `${sujetos[Math.floor(indice / 5) % sujetos.length]} ${acciones[indice % acciones.length]}.`);
        }

        function crearLeccionesLectura() {
            const grado = gradoLecturasActual;
            const cuentos = typeof CUENTOS_LECTURA !== 'undefined' ? CUENTOS_LECTURA[bandaPorGrado(grado)] || [] : [];
            return configuracionLecturas.flatMap((configuracion, indiceZona) => {
                if (configuracion.nivel === 'facil') {
                    const frases = frasesDelGrado(grado, configuracion.cantidad * 5);
                    return Array.from({ length: configuracion.cantidad }, (_, indice) => ({
                        nivel: 'facil', titulo: `${configuracion.nombre} ${indice + 1}`,
                        frases: frases.slice(indice * 5, indice * 5 + 5), cuento: ''
                    }));
                }
                // Pradera: cuentos 1 a 4 del grado · Montaña: cuentos 5 a 8 del grado
                const cuentosZona = cuentos.slice((indiceZona - 1) * CUENTOS_POR_REGION, indiceZona * CUENTOS_POR_REGION);
                return Array.from({ length: configuracion.cantidad }, (_, indice) => {
                    const cuento = cuentosZona[indice % cuentosZona.length];
                    return {
                        nivel: configuracion.nivel, titulo: `${configuracion.nombre} ${indice + 1}`,
                        frases: cuento ? cuento.partes : frasesDelGrado(grado, 5), cuento: cuento ? cuento.titulo : ''
                    };
                });
            });
        }

        let leccionesLectura = crearLeccionesLectura();

        function ajustarLecturasAlGrado(grado) {
            const g = gradoContenido(grado);
            if (g === gradoLecturasActual && leccionesLectura.length) return;
            gradoLecturasActual = g;
            const bosque = configuracionLecturas[0];
            bosque.cantidad = NIVELES_BOSQUE_POR_GRADO[g];
            bosque.frases = bosque.cantidad * 5;
            leccionesLectura = crearLeccionesLectura();
        }

        // ---------------- APRENDE PALABRAS ----------------
        // 1°: vocales y sílabas → sílabas trabadas → palabras cortas.
        // 2° a 6°: todas las palabras se ordenan de la más fácil a la más difícil (largo, sílabas trabadas,
        // acentos) y se reparten en grupos: cada grado tiene sus propias palabras, sin repetir entre grados.
        // 6° termina con las larguísimas (esternocleidomastoideo).
        const NIVELES_PALABRAS_POR_ZONA = 40;   // múltiplo de 10: cada mundo del mapa tiene 10 niveles
        const configuracionNivelesPalabras = [
            { nivel: 'facil', nombre: 'Bosque', cantidad: NIVELES_PALABRAS_POR_ZONA, meta: NIVELES_PALABRAS_POR_ZONA * 5 },
            { nivel: 'medio', nombre: 'Pradera', cantidad: NIVELES_PALABRAS_POR_ZONA, meta: NIVELES_PALABRAS_POR_ZONA * 5 },
            { nivel: 'avanzado', nombre: 'Montaña', cantidad: NIVELES_PALABRAS_POR_ZONA, meta: NIVELES_PALABRAS_POR_ZONA * 5 }
        ];
        const PALABRAS_POR_ZONA = NIVELES_PALABRAS_POR_ZONA * 5;

        // Palabras que no son para niños (vienen en el vocabulario general): no se usan.
        const PALABRAS_NO_APTAS = /terroris|cigarr|droga|asesin|^mat(ar|a|o|ó|é|aron|aste|amos|ado|ada|ará|aré|arlo|arla|arte|arme)$|muert|^muere|^morir|sangr|borrach|cervez|alcohol|sexo|sexual|desnud|pistol|dispar|cadáver|suicid|^viol[aó]|prostit|maldi|estúpid|idiota|imbécil|^odi[aoé]|ridícul|polític|militar|guerra|bomba|^armas?$|cárcel|prisión|criminal|crimen|ladr[oó]n|^robar|^robo|secuestr|demonio|infierno|diablo|whisky|tequila|venganza|matanza|herid|golpe|pele[ao]|mierd|carajo|^culo$|^traser|^víctima|ejecuci|bastard|^perra|^zorra|fumar|veneno|cuchill|enemig|nazi|esclav|tortur/i;

        function repetirHasta(lista, cantidad) {
            return Array.from({ length: cantidad }, (_, indice) => lista[indice % lista.length]);
        }

        function crearSilabasFaciles(cantidad = PALABRAS_POR_ZONA) {
            const vocales = ['a', 'e', 'i', 'o', 'u'];
            const consonantes = ['b', 'c', 'd', 'f', 'g', 'j', 'l', 'm', 'n', 'ñ', 'p', 'r', 's', 't', 'v', 'z', 'ch', 'll'];
            return repetirHasta([
                ...vocales,
                ...consonantes.flatMap(consonante => vocales.map(vocal => consonante + vocal)),
                'que', 'qui', 'gue', 'gui', 'güe', 'güi'
            ], cantidad);
        }

        // Sílabas inversas (al, en…) y trabadas (bla, pre, tri…)
        function crearSilabasTrabadas(cantidad = PALABRAS_POR_ZONA) {
            const vocales = ['a', 'e', 'i', 'o', 'u'];
            const inversas = ['l', 'n', 's', 'r'].flatMap(final => vocales.map(vocal => vocal + final));
            const grupos = ['bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr', 'tr'];
            const trabadas = grupos.flatMap(grupo => vocales.map(vocal => grupo + vocal));
            return repetirHasta([...inversas, ...trabadas, 'pan', 'sol', 'mar', 'con', 'los', 'del', 'mis', 'sin', 'por', 'tus'], cantidad);
        }

        // Todas las palabras de la más fácil a la más difícil (se calcula una sola vez)
        let escaleraPalabras = null;
        function obtenerEscaleraPalabras() {
            if (escaleraPalabras) return escaleraPalabras;
            const vocabulario = window.vocabularioPalabrasPorNivel || { facil: [], medio: [], avanzado: [] };
            const largo = palabra => Array.from(palabra).length;
            const retos = palabra => (palabra.toLowerCase().match(/(pr|br|tr|dr|cr|gr|fr|pl|bl|cl|gl|fl|rr|ll|ch|qu|gu|x)/g) || []).length +
                (/[áéíóú]/i.test(palabra) ? 1 : 0) + (/ü/i.test(palabra) ? 1 : 0);
            const vistas = new Set();
            const todas = [...vocabulario.facil, ...vocabulario.medio, ...vocabulario.avanzado, ...(window.PALABRAS_LARGUISIMAS || [])]
                .filter(palabra => {
                    const clave = String(palabra || '').toLowerCase();
                    if (!clave || vistas.has(clave) || largo(clave) < 2 || PALABRAS_NO_APTAS.test(clave)) return false;
                    vistas.add(clave);
                    return true;
                })
                .sort((a, b) => largo(a) - largo(b) || retos(a) - retos(b) || a.localeCompare(b, 'es'));
            // 16 grupos (la Montaña de 1° y 3 por cada grado de 2° a 6°). Si sobran, se quitan las más cortas.
            const necesarias = 16 * PALABRAS_POR_ZONA;
            escaleraPalabras = todas.slice(Math.max(0, todas.length - necesarias));
            return escaleraPalabras;
        }

        function grupoDePalabras(numero) {
            return obtenerEscaleraPalabras().slice(numero * PALABRAS_POR_ZONA, (numero + 1) * PALABRAS_POR_ZONA);
        }

        function nombreGrupoPalabras(palabras) {
            const largos = palabras.map(palabra => Array.from(palabra).length);
            const menor = Math.min(...largos), mayor = Math.max(...largos);
            if (menor >= 12) return 'palabras larguísimas';
            if (menor === mayor) return `palabras de ${menor} letras`;
            return mayor === menor + 1 ? `palabras de ${menor} y ${mayor} letras` : `palabras de ${menor} a ${mayor} letras`;
        }

        // Las 3 regiones del grado: [tipo, nombre, palabras]
        function rutaPalabrasDelGrado(grado) {
            const g = gradoContenido(grado);
            const regiones = ['Bosque', 'Pradera', 'Montaña'];
            if (g === 1) {
                const cortas = grupoDePalabras(0);
                return [
                    ['silabas', 'Bosque de vocales y sílabas', crearSilabasFaciles()],
                    ['silabas', 'Pradera de sílabas trabadas', crearSilabasTrabadas()],
                    ['palabras', `Montaña de ${nombreGrupoPalabras(cortas)}`, cortas]
                ];
            }
            const nombres = [];
            return regiones.map((region, indice) => {
                const palabras = grupoDePalabras(1 + (g - 2) * 3 + indice);
                let nombre = nombreGrupoPalabras(palabras);
                // Mismo largo que la región anterior: estas traen más sílabas trabadas y acentos
                if (nombres.includes(nombre)) nombre += ' con retos';
                nombres.push(nombreGrupoPalabras(palabras));
                return ['palabras', `${region} de ${nombre}`, palabras];
            });
        }

        let gradoPalabrasActual = 1;
        let rutaPalabrasActual = rutaPalabrasDelGrado(1);

        function crearLeccionesPalabras() {
            let indiceGlobal = 0;
            return configuracionNivelesPalabras.flatMap((configuracion, indiceZona) => {
                const palabras = rutaPalabrasActual[indiceZona][2];
                const lecciones = Array.from({ length: configuracion.cantidad }, (_, indice) => ({
                    nivel: configuracion.nivel,
                    titulo: `Nivel ${indiceGlobal + indice + 1}`,
                    palabras: palabras.slice(indice * 5, indice * 5 + 5)
                })).filter(leccion => leccion.palabras.length);
                indiceGlobal += configuracion.cantidad;
                return lecciones;
            });
        }

        let leccionesPalabras = crearLeccionesPalabras();

        // Se llama al entrar: cambia las palabras y los nombres de las 3 regiones según el grado
        function ajustarPalabrasAlGrado(grado) {
            const g = gradoContenido(grado);
            if (g !== gradoPalabrasActual) {
                gradoPalabrasActual = g;
                rutaPalabrasActual = rutaPalabrasDelGrado(g);
                leccionesPalabras = crearLeccionesPalabras();
            }
            if (typeof zonasPalabras !== 'undefined') {
                configuracionNivelesPalabras.forEach((configuracion, indice) => {
                    zonasPalabras[configuracion.nivel] = rutaPalabrasActual[indice][1];
                });
            }
        }

        function obtenerUnidadNivelPalabras(nivel) {
            const indice = configuracionNivelesPalabras.findIndex(item => item.nivel === nivel);
            return rutaPalabrasActual[indice]?.[0] === 'silabas' ? 'sílabas' : 'palabras';
        }

        let modalCallback = null;
        let reconocimientoVoz = null;
        let tiempoInicioLectura = 0;
        let textoLecturaActual = "";
        let palabrasOriginalesArray = [];
        let palabrasReconocidasSet = new Set();
        let leccionLecturaActual = null;
        let indiceFraseLecturaActual = 0;
        let nivelSeleccionadoActual = 'facil';
        let modoRepasoPalabras = false; 
        let modoRepasoLectura = false;
        let nivelLecturaSeleccionado = 'facil';
        let palabraObjetivoActual = '';
        let leccionPalabrasActual = null;
        let palabrasLeccionCompletadas = new Set();
        let progresoLeccionPalabrasInicial = 0;
        let palabrasNecesariasParaCompletar = 5;
        let escuelasYGrupos = {}; 

        // --- SISTEMA DE CLÍNICA Y ERRORES ---
        // El reconocimiento de voz falla mucho con vocales y sílabas sueltas: esas no se mandan a la Clínica como "palabras difíciles"
        const LETRAS_MINIMAS_CLINICA = 4;
        function normalizarPalabraClinica(palabra) {
            return String(palabra || '')
                .toLowerCase()
                .normalize('NFC')
                .replace(/[^\p{L}\p{N}]/gu, '')
                .trim();
        }
        async function registrarErrorPalabra(palabra) {
            return registrarErroresPalabras([palabra]);
        }
        // Registra un conjunto de palabras como errores (la base suma 1 a cada una)
        async function registrarErroresPalabras(palabras) {
            if (!esPortalAlumno()) return false;
            const lista = [...new Set((palabras || []).map(normalizarPalabraClinica).filter(palabra =>
                palabra && Array.from(palabra).length >= LETRAS_MINIMAS_CLINICA && palabra.length <= 40
            ))].slice(0, 50);
            if (!lista.length) return true;
            const { data, error } = await rpcAlumno('alumno_sumar_palabras', { p_palabras: lista });
            if (error || data === false) {
                console.error('[Clínica] No se pudo guardar la palabra difícil:', error);
                return false;
            }
            return true;
        }
        //Mariela

        async function removerErrorPalabra(palabra) {
            if (!esPortalAlumno()) return false;
            const palabraNormalizada = normalizarPalabraClinica(palabra);
            if (!palabraNormalizada) return false;
            const { data, error } = await rpcAlumno('alumno_quitar_palabra', { p_palabra: palabraNormalizada });
            return !error && data !== false;
        }

        async function iniciarRepasoErrores() {
            cambiarPantalla('pantalla-clinica');
            const datos = await obtenerDatosAlumno();
            const dicc = datos?.palabras_dificiles || {};
            const dificultadesNormalizadas = {};
            Object.entries(dicc).forEach(([palabra, cantidad]) => {
                const clave = normalizarPalabraClinica(palabra);
                if (clave && Array.from(clave).length >= LETRAS_MINIMAS_CLINICA) {
                    dificultadesNormalizadas[clave] = Math.max(
                        Number(dificultadesNormalizadas[clave] || 0),
                        Number(cantidad || 0)
                    );
                }
            });
            const palabrasClinica = Object.keys(dificultadesNormalizadas)
                .filter(palabra => dificultadesNormalizadas[palabra] >= 2);
            const contenedor = document.getElementById('lista-errores-contenedor');
            const mensajeVacio = document.getElementById('mensaje-sin-errores');

            contenedor.innerHTML = '';
            if (palabrasClinica.length === 0) {
                contenedor.classList.add('oculta');
                mensajeVacio.classList.remove('oculta');
            } else {
                contenedor.classList.remove('oculta');
                mensajeVacio.classList.add('oculta');
                palabrasClinica.forEach((palabra, indice) => {
                    const tarjeta = document.createElement('div');
                    tarjeta.className = 'tarjeta-palabra';
                    tarjeta.id = `tarjeta-clinica-${indice}`;
                    tarjeta.innerHTML = `
                            <h3>${palabra}</h3>
                            <button class="btn-primario" onclick="abrirModalPalabraVozClinica('${escaparHTML(palabra).replace(/'/g, '&#39;')}', ${indice})">🎤 Repasar</button>
                    `;
                    contenedor.appendChild(tarjeta);
                    hacerHablable(tarjeta.querySelector('h3'), () => palabra);
                });
            }
        }
