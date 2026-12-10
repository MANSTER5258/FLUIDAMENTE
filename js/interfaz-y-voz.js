// --- SISTEMA DE MODALES PERSONALIZADOS ---
        function mostrarAlerta(mensaje, tipo = 'info') {
            // Los mensajes cortos de error o de éxito se muestran como aviso pequeño
            // arriba de la pantalla, en lugar de una ventana que tapa todo.
            const texto = String(mensaje);
            const esCorto = !/<(h3|br|p|span|select|div)\b/i.test(texto) && texto.replace(/<[^>]+>/g, '').trim().length <= 160;
            if (esCorto && (tipo === 'error' || tipo === 'exito') && typeof window.mostrarAviso === 'function') {
                return window.mostrarAviso(texto, tipo);
            }

            const modal = document.getElementById('modal-alerta');
            const icono = document.getElementById('alerta-icono');
            const btn = document.getElementById('btn-alerta-ok');

            document.getElementById('alerta-mensaje').innerHTML = mensaje;
            const pose = tipo === 'exito' ? 'feliz' : tipo === 'error' ? 'triste' : 'pensando';
            icono.innerHTML = window.Companero
                ? `<img class="alerta-mascota anim-${pose}" src="${window.Companero.urlPose(pose)}" alt="">`
                : (tipo === 'exito' ? '✅' : tipo === 'error' ? '❌' : 'ℹ️');

            if(tipo === 'exito') {
                btn.style.backgroundColor = 'var(--verde-exito)';
                btn.style.boxShadow = '0 3px 0 #059669';
            } else if (tipo === 'error') {
                btn.style.backgroundColor = 'var(--rojo-alerta)';
                btn.style.boxShadow = '0 3px 0 #B91C1C';
            } else {
                btn.style.backgroundColor = 'var(--azul-primario)';
                btn.style.boxShadow = '0 3px 0 var(--azul-hover)';
            }

            modal.classList.remove('oculta');
            btn.onclick = () => modal.classList.add('oculta');
            setTimeout(() => btn.focus({ preventScroll: true }), 50);
        }

        function mostrarConfirmacion(mensaje, callback) {
            const modal = document.getElementById('modal-confirmacion');
            document.getElementById('confirmacion-mensaje').innerHTML = mensaje.replace(/\n/g, '<br>');
            modal.classList.remove('oculta');
            
            document.getElementById('btn-confirmacion-ok').onclick = () => {
                modal.classList.add('oculta');
                callback();
            };
        }

        function escaparHTML(texto) {
            return String(texto).replace(/[&<>"']/g, caracter => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            })[caracter]);
        }

        function cerrarModalConfirmacion() {
            document.getElementById('modal-confirmacion').classList.add('oculta');
        }

        function obtenerFechaLocal() {
            const d = new Date();
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`; 
        }

        function calcularRachaVisual(diasGuardados, ultimaLectura) {
            if (!ultimaLectura || !diasGuardados) return 0;
            const hoy = obtenerFechaLocal();
            const fechaBD = ultimaLectura.substring(0, 10);
            if (fechaBD === hoy) return diasGuardados;
            
            const [yU, mU, dU] = fechaBD.split('-').map(Number);
            const [yH, mH, dH] = hoy.split('-').map(Number);
            const fU = new Date(yU, mU - 1, dU);
            const fH = new Date(yH, mH - 1, dH);
            const diferencia = Math.round((fH - fU) / (1000 * 60 * 60 * 24));
            
            if (diferencia === 1) return diasGuardados; 
            return 0; 
        }

        function fechaLocalDesdeTexto(valor) {
            if (!valor) return null;
            const texto = String(valor);
            if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
                const [y, m, d] = texto.split('-').map(Number);
                return new Date(y, m - 1, d);
            }
            const fechaISO = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(texto) &&
                !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(texto)
                ? `${texto.replace(' ', 'T')}Z`
                : texto;
            const fecha = new Date(fechaISO);
            return Number.isNaN(fecha.getTime()) ? null : fecha;
        }

        function claveFechaLocal(fecha) {
            const year = fecha.getFullYear();
            const month = String(fecha.getMonth() + 1).padStart(2, '0');
            const day = String(fecha.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        }

        function diferenciaDiasCalendario(fechaInicial, fechaFinal) {
            const convertir = fecha => {
                const [year, month, day] = fecha.split('-').map(Number);
                return Date.UTC(year, month - 1, day);
            };
            return Math.round((convertir(fechaFinal) - convertir(fechaInicial)) / 86400000);
        }

        function obtenerFechaCreacion(registro) {
            if (!registro) return null;
            const campos = ['created_at', 'fecha_registro', 'fecha_creacion', 'creado_en', 'inserted_at', 'fecha'];
            const campo = campos.find(nombre => registro[nombre]);
            return campo ? registro[campo] : null;
        }

        function diasEntre(desde, hasta) {
            const a = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
            const b = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
            return Math.round((b - a) / 86400000);
        }

        function describirDia(valor) {
            if (!valor) return '';
            const texto = String(valor);
            const soloFecha = /^\d{4}-\d{2}-\d{2}$/.test(texto);
            const fecha = fechaLocalDesdeTexto(texto);
            if (!fecha) return '';
            const clave = soloFecha ? texto : claveFechaLocal(fecha);
            const hoy = claveFechaLocal(new Date());
            const diferencia = diferenciaDiasCalendario(clave, hoy);
            if (diferencia === 0) return 'hoy';
            if (diferencia === 1) return 'ayer';
            const fechaFormato = soloFecha ? new Date(`${texto}T12:00:00Z`) : fecha;
            return 'el ' + new Intl.DateTimeFormat('es-MX', {
                day: 'numeric',
                month: 'long',
                ...(soloFecha ? { timeZone: 'UTC' } : {})
            }).format(fechaFormato);
        }

        // Pinta los últimos 7 días (L M M J V S D) y enciende los que forman la racha actual.
        function pintarSemanaRacha(contenedor, diasRacha, ultimaLectura) {
            if (!contenedor) return;
            const hoy = new Date();
            const ultima = fechaLocalDesdeTexto(ultimaLectura ? String(ultimaLectura).substring(0, 10) : null);
            const letra = new Intl.DateTimeFormat('es-MX', { weekday: 'narrow' });
            contenedor.replaceChildren();
            for (let atras = 6; atras >= 0; atras--) {
                const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - atras);
                const encendido = Boolean(ultima) && diasRacha > 0 &&
                    diasEntre(dia, ultima) >= 0 && diasEntre(dia, ultima) < diasRacha;
                const punto = document.createElement('span');
                punto.className = `semana-dia${encendido ? ' encendido' : ''}${atras === 0 ? ' hoy' : ''}`;
                punto.textContent = encendido ? '🔥' : letra.format(dia).toUpperCase();
                punto.title = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric' }).format(dia);
                contenedor.appendChild(punto);
            }
        }

        function mensajeRacha(diasVisuales, ultimaLectura, paraFamilia = false) {
            const practicoHoy = describirDia(ultimaLectura ? String(ultimaLectura).substring(0, 10) : null) === 'hoy';
            if (paraFamilia) {
                if (practicoHoy) return 'Ya practicó hoy ✓';
                if (diasVisuales > 0) return 'Hoy aún no practica';
                return ultimaLectura ? `Última práctica: ${describirDia(String(ultimaLectura).substring(0, 10))}` : 'Aún no practica';
            }
            if (practicoHoy) return '¡Ya practicaste hoy! 🎉';
            if (diasVisuales > 0) return '¡Practica hoy para no perderla!';
            return 'Practica hoy para empezar tu racha';
        }

        function pintarRachaAlumno(rachaData) {
            const diasVisuales = rachaData ? calcularRachaVisual(parseInt(rachaData.dias_consecutivos), rachaData.ultima_lectura) : 0;
            document.getElementById('racha-dias').innerText = `${diasVisuales} día${diasVisuales !== 1 ? 's' : ''}`;
            pintarSemanaRacha(document.getElementById('semana-racha-alumno'), diasVisuales, rachaData?.ultima_lectura);
            const mensaje = document.getElementById('racha-mensaje-alumno');
            if (mensaje) mensaje.innerText = mensajeRacha(diasVisuales, rachaData?.ultima_lectura);
        }

        async function cargarRachaVisual(datosPrevios = null) {
            if (!esPortalAlumno()) return;
            const datos = datosPrevios || await obtenerDatosAlumno();
            pintarRachaAlumno(datos?.racha || null);
        }

        async function registrarPracticaParaRacha() {
            if (!esPortalAlumno()) return;
            const { data, error } = await rpcAlumno('alumno_registrar_racha');
            if (error || !data) {
                console.error('[Racha] No se pudo registrar la práctica:', error);
                return;
            }
            pintarRachaAlumno(data);
        }

        // ===== RECONOCIMIENTO DE VOZ =====
        const TOLERANCIA_PALABRA_LARGA = 6; 
        const ALIAS_FONETICOS = {
            ka: ['k'],
            ko: ['k'],
            ku: ['k'],
            se: ['s'],
            si: ['s'],
            je: ['g'],
            ji: ['g'],
            ke: ['k'],
            ki: ['k'],
            be: ['b'],
            de: ['d'],
            pe: ['p'],
            te: ['t'],
            ve: ['b']
        };
        let lecturaVozActiva = false;
        let tokensPreviosVoz = [];
        let sesionPalabraId = 0;

        function limpiarTexto(texto) {
            return (texto || "").toLowerCase()
                .replace(/ñ/g, "ɲ").replace(/ü/g, "w")
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .replace(/[^\p{L}\p{N}\s]/gu, " ")
                .replace(/\s+/g, " ").trim();
        }

        function claveFonetica(p) {
            return p
                .replace(/(?<!c)h/g, "")
                .replace(/ch/g, "ʧ")
                .replace(/ll/g, "y")
                .replace(/rr/g, "R").replace(/^r/, "R")
                .replace(/qu/g, "k").replace(/q/g, "k")
                .replace(/g(?=[ei])/g, "j")
                .replace(/gu(?=[ei])/g, "g")
                .replace(/c(?=[ei])/g, "s").replace(/c/g, "k")
                .replace(/z/g, "s").replace(/v/g, "b").replace(/x/g, "ks")
                .replace(/y$/, "i")
                .replace(/([^aeiouR])\1+/g, "$1");
        }

        function normalizarFonetica(texto) {
            return limpiarTexto(texto).split(" ").filter(Boolean).map(claveFonetica).join(" ");
        }

        function distanciaEdicion(a, b) {
            const f = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
            for (let j = 1; j <= b.length; j++) f[0][j] = j;
            for (let i = 1; i <= a.length; i++)
                for (let j = 1; j <= b.length; j++)
                    f[i][j] = Math.min(f[i - 1][j] + 1, f[i][j - 1] + 1, f[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
            return f[a.length][b.length];
        }

        function sonIguales(objetivo, dicho) {
            if (!objetivo || !dicho) return false;
            if (objetivo === dicho) return true;
            if ((ALIAS_FONETICOS[objetivo] || []).includes(dicho)) return true;
            return objetivo.length >= TOLERANCIA_PALABRA_LARGA && distanciaEdicion(objetivo, dicho) <= 1;
        }

        function esPalabraCorrecta(dicho, objetivo) {
            const objRaw = limpiarTexto(objetivo);
            const objetivoClave = normalizarFonetica(objetivo);
            const rawTokens = limpiarTexto(dicho).split(" ").filter(Boolean);
            const tokens = rawTokens.map(claveFonetica);
            if (!objetivoClave || !tokens.length) return false;
            const candidatos = [...tokens, tokens.join("")];
            if (candidatos.includes(objetivoClave)) return true;
            if (objRaw.length <= 3) {
                if (candidatos.some(c => sonIguales(objetivoClave, c))) return true;
                const colapsa = s => s.replace(/([aeiou])\1+/g, "$1");
                if (candidatos.some(c => colapsa(c) === colapsa(objetivoClave))) return true;
                const m = objRaw.match(/^(ch|[bcdgptv])e$/);
                if (m) {
                    const letras = m[1] === "v" ? ["v", "b"] : m[1] === "b" ? ["b", "v"] : [m[1]];
                    if (rawTokens.some(tk => letras.includes(tk))) return true;
                }
                return false;
            }
            return candidatos.some(c => sonIguales(objetivoClave, c));
        }

        // ===== SINTESIS DE VOZ =====
        const VELOCIDAD_VOZ = 0.85; 
        const VOZ_PREFERIDA = "";   
        let vozElegida = null;

        function elegirVozEspanol() {
            const voces = window.speechSynthesis.getVoices().filter(v => (v.lang || "").toLowerCase().startsWith("es"));
            if (!voces.length) return null;
            if (VOZ_PREFERIDA) {
                const elegida = voces.find(v => v.name.includes(VOZ_PREFERIDA));
                if (elegida) return elegida;
            }
            const puntos = v => {
                const lang = (v.lang || "").replace("_", "-").toLowerCase();
                let p = lang === "es-mx" ? 30 : (lang === "es-us" || lang === "es-419") ? 25 : lang === "es-es" ? 5 : 1;
                if (/natural|neural|online/i.test(v.name)) p += 100;
                if (/google/i.test(v.name)) p += 60;
                if (/espeak|compact/i.test(v.name)) p -= 50;
                return p;
            };
            return voces.sort((x, y) => puntos(y) - puntos(x))[0];
        }

        if ("speechSynthesis" in window) { 
            vozElegida = elegirVozEspanol();
            window.speechSynthesis.addEventListener("voiceschanged", () => { vozElegida = elegirVozEspanol(); });
        }

        // Revisa lo que necesita el micrófono. Devuelve el mensaje del problema, o "" si todo está bien.
        function diagnosticarVoz() {
            const ua = navigator.userAgent;
            const esIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
            if (!window.isSecureContext) return "🔒 El micrófono solo funciona en páginas seguras (que empiecen con https://). Abre la app desde su dirección https:// y vuelve a intentarlo.";
            if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|; wv\)/i.test(ua)) return "📱 Estás en el navegador interno de otra app. Abre el enlace en " + (esIOS ? "Safari" : "Chrome") + " para poder usar el micrófono.";
            if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return esIOS
                ? "📱 En iPhone y iPad el micrófono solo funciona en Safari (iOS 14.5 o más nuevo), con Dictado activado en Ajustes → General → Teclado."
                : "Tu navegador no soporta reconocimiento de voz. Usa Google Chrome.";
            if (!navigator.onLine) return "📶 Sin internet. El reconocimiento de voz la necesita; revisa tu conexión.";
            return "";
        }

        // Pasa en teléfonos sin los servicios de Google (por ejemplo Huawei recientes): el navegador no tiene con qué reconocer la voz
        const MENSAJE_SERVICIO_VOZ = "🔧 Este dispositivo no puede usar el reconocimiento de voz del navegador. Suele pasar en teléfonos Huawei sin servicios de Google. Prueba con otro celular, una tablet o una computadora.";

        let avisoVozMostrado = false;
        function avisarFalloSonido() {
            if (avisoVozMostrado) return;
            avisoVozMostrado = true;
            mostrarAlerta("🔇 No pude reproducir el sonido. Revisa el volumen multimedia, que el modo silencio esté apagado (iPhone o iPad) y que el dispositivo tenga una voz en español (Android: Ajustes → Sistema → Idioma → Salida de texto a voz). En Huawei sin servicios de Google es común que falte esa voz.", 'error');
        }

        function pronunciar(texto) {
            if (!("speechSynthesis" in window)) return mostrarAlerta("Este navegador no puede reproducir voz. Usa Chrome (Android) o Safari (iPhone y iPad).", 'error');
            const limpio = (texto || "").replace(/[.,;:!?¡¿"()]/g, "").trim();
            if (!limpio) return;
            const sintetizador = window.speechSynthesis;
            const enunciado = new SpeechSynthesisUtterance(limpio);
            const voz = vozElegida || elegirVozEspanol();
            enunciado.lang = voz ? (voz.lang || "es-MX").replace("_", "-") : "es-MX"; // Android escribe "es_MX", que no es válido
            if (voz) enunciado.voice = voz;
            enunciado.rate = VELOCIDAD_VOZ;
            enunciado.volume = 1; // volumen máximo de la app; el resto lo da el volumen del dispositivo
            let empezo = false;
            enunciado.onstart = () => { empezo = true; };
            enunciado.onerror = (e) => { if (e.error !== "canceled" && e.error !== "interrupted") avisarFalloSonido(); };
            const hablar = () => {
                try { sintetizador.resume(); } catch (e) {}
                sintetizador.speak(enunciado);
                setTimeout(() => { if (!empezo && !sintetizador.speaking) avisarFalloSonido(); }, 2500);
            };
            if (sintetizador.speaking || sintetizador.pending) { sintetizador.cancel(); setTimeout(hablar, 80); } else { hablar(); }
        }

        function hacerHablable(elemento, obtenerTexto, antes) {
            elemento.classList.add("hablable");
            elemento.setAttribute("role", "button");
            elemento.setAttribute("tabindex", "0");
            elemento.setAttribute("title", "Toca para escuchar");
            const alActivar = (e) => {
                if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                if (lecturaVozActiva) return; 
                if (antes) antes();
                pronunciar(obtenerTexto());
                elemento.classList.add("pronunciando");
                setTimeout(() => elemento.classList.remove("pronunciando"), 700);
            };
            elemento.addEventListener("click", alActivar);
            elemento.addEventListener("keydown", alActivar);
        }

        function detenerMicroModal() {
            sesionPalabraId++;
            const reconocimientoActivo = reconocimientoVoz;
            reconocimientoVoz = null;
            if (reconocimientoActivo) { try { reconocimientoActivo.abort(); } catch(e) {} }
            document.getElementById('modal-palabra-estado').innerText = "Toca «Hablar» y dila en voz alta.";
        }

        const PROGRESO_VACIO = { facil: 0, medio: 0, avanzado: 0, lecturas_facil: 0, lecturas_medio: 0, lecturas_avanzado: 0 };
        async function obtenerProgresoAlumno() {
            const data = await obtenerDatosAlumno();
            if (!data) return { ...PROGRESO_VACIO };
            return { facil: data.progreso_facil || 0, medio: data.progreso_medio || 0, avanzado: data.progreso_avanzado || 0, lecturas_facil: data.lecturas_facil || 0, lecturas_medio: data.lecturas_medio || 0, lecturas_avanzado: data.lecturas_avanzado || 0 };
        }

        function actualizarRangoAlumno(progreso) {
            const nivelTresAlcanzado = (progreso.medio || 0) >= configuracionNivelesPalabras[1].meta ||
                (progreso.lecturas_medio || 0) >= configuracionLecturas[1].frases ||
                (progreso.avanzado || 0) > 0 || (progreso.lecturas_avanzado || 0) > 0;
            const nivelDosAlcanzado = (progreso.facil || 0) >= configuracionNivelesPalabras[0].meta ||
                (progreso.lecturas_facil || 0) >= configuracionLecturas[0].frases ||
                (progreso.medio || 0) > 0 || (progreso.lecturas_medio || 0) > 0;
            const rango = nivelTresAlcanzado ? 'Avanzado' : nivelDosAlcanzado ? 'Intermedio' : 'Principiante';
            document.getElementById('rango-texto').innerText = rango;
            const siguiente = document.getElementById('rango-siguiente');
            if (siguiente) siguiente.innerText = nivelTresAlcanzado ? '¡Llegaste al rango más alto! 🏆' : `Siguiente: ${nivelDosAlcanzado ? 'Avanzado' : 'Intermedio'}`;
        }

        async function guardarProgresoAlumno(progreso) {
            if (!esPortalAlumno()) return;
            const limpio = {};
            Object.keys(PROGRESO_VACIO).forEach(clave => {
                const valor = Math.floor(Number(progreso?.[clave]) || 0);
                limpio[clave] = Math.min(Math.max(valor, 0), 100000);
            });
            const { data, error } = await rpcAlumno('alumno_guardar_progreso', { p_progreso: limpio });
            if (error || data === false) return mostrarAlerta('No se pudo guardar tu avance. Revisa tu conexión.', 'error');
            actualizarRangoAlumno(progreso);
        }

        function abrirModalCustom(titulo, placeholder, callback) {
            document.getElementById('modal-titulo').innerText = titulo;
            const input = document.getElementById('modal-input-texto');
            input.value = ''; input.placeholder = placeholder;
            document.getElementById('modal-custom').classList.remove('oculta');
            input.focus(); modalCallback = callback;
        }

        function cerrarModalCustom() { document.getElementById('modal-custom').classList.add('oculta'); modalCallback = null; }
        document.getElementById('modal-btn-confirmar').onclick = function() {
            const val = document.getElementById('modal-input-texto').value;
            const cb = modalCallback; cerrarModalCustom(); if (cb) cb(val);
        };

        function cambiarPantalla(idDestino) {
            document.querySelectorAll('.pantalla').forEach(p => { p.classList.remove('activa'); p.classList.add('oculta'); });
            document.getElementById(idDestino).classList.remove('oculta');
            document.getElementById(idDestino).classList.add('activa');
            document.dispatchEvent(new CustomEvent('pantalla-cambiada', { detail: idDestino }));
        }

        function cambiarTabLogin(rol) {
            document.querySelectorAll('.tab').forEach(t => t.classList.remove('activa'));
            document.getElementById('tab-' + rol).classList.add('activa');
            document.getElementById('form-alumno').classList.add('oculta');
            document.getElementById('form-padre').classList.add('oculta');
            document.getElementById('form-docente').classList.add('oculta');
            document.getElementById('form-' + rol).classList.remove('oculta');
            const primerCampo = document.querySelector('#form-' + rol + ' input');
            if (primerCampo && window.matchMedia('(hover: hover)').matches) primerCampo.focus();
        }

        const ICONO_OJO_ABIERTO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
        const ICONO_OJO_CERRADO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

        function alternarVisibilidadContrasena(idCampo, boton) {
            const campo = document.getElementById(idCampo);
            if (!campo || !boton) return;
            const mostrar = campo.type === 'password';

            campo.type = mostrar ? 'text' : 'password';
            boton.innerHTML = mostrar ? ICONO_OJO_CERRADO : ICONO_OJO_ABIERTO;
            boton.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
            boton.setAttribute('title', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
            boton.setAttribute('aria-pressed', String(mostrar));
        }

        function alternarVisibilidadContrasenaLogin() {
            alternarVisibilidadContrasena('docente-pass', document.getElementById('docente-pass-toggle'));
        }

        function alternarVisibilidadContrasenaRegistro() {
            alternarVisibilidadContrasena('reg-pass', document.getElementById('reg-pass-toggle'));
        }
