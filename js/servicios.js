const SUPABASE_URL = 'https://fucawnpgurwkhvdklejy.supabase.co';
        const ANON_KEY_CORRECTA = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ1Y2F3bnBndXJ3a2h2ZGtsZWp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI1MTcyMTEsImV4cCI6MjEwODA5MzIxMX0.RvdoVCBtSJOGnijoCrO4ig6qWkO9J7_-sXHBpYDOki8';

       
        const URL_APP = window.location.origin + window.location.pathname;
        const enlaceCorreo = (() => {
            const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
            const query = new URLSearchParams(window.location.search);
            const leer = clave => hash.get(clave) || query.get(clave) || '';
            return {
                recuperacion: leer('type') === 'recovery',
                error: leer('error_code') || leer('error'),
                descripcion: leer('error_description')
            };
        })();
        let recuperacionPendiente = enlaceCorreo.recuperacion;
        let pantallaNuevaContrasenaAbierta = false;

        const { createClient } = supabase;
        const _supabase = createClient(SUPABASE_URL, ANON_KEY_CORRECTA);

        let modoClinica = false;
        let indiceClinicaActual = -1;

        // El audio del micrófono solo se analiza en memoria para sacar el tono (un número).
        // No se graba, no se guarda y no se envía a ningún lado; al terminar se apaga el micrófono.
        let contextoAudioTono, analizadorTono, microfonoTono, idAnimacionTono, flujoMicrofonoTono;
        let frecuenciasCapturadas = [];
        let muestrasFrecuenciaCapturadas = 0;

        function vozDetectada(frecuencia, muestras) {
            return Number.isFinite(Number(frecuencia)) && Number(frecuencia) > 0 && Number(muestras) >= 3;
        }

        function validarFrecuenciaVoz(referencia, observada, muestras) {
            const voz = vozDetectada(observada, muestras);
            const base = Number(referencia);
            return {
                vozDetectada: voz,
                valida: Number.isFinite(base) && base > 0 && voz &&
                    Number(observada) >= base / 2 && Number(observada) <= base * 2
            };
        }

        async function iniciarCapturaFrecuencia() {
            detenerCapturaFrecuencia();
            frecuenciasCapturadas = [];
            muestrasFrecuenciaCapturadas = 0;
            try {
                const AudioContext = window.AudioContext || window.webkitAudioContext;
                if (!AudioContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
                    throw new Error('El navegador no permite acceder al micrófono.');
                }
                contextoAudioTono = new AudioContext();
                if (contextoAudioTono.state === 'suspended') await contextoAudioTono.resume();
                analizadorTono = contextoAudioTono.createAnalyser();
                analizadorTono.fftSize = 2048;
                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                flujoMicrofonoTono = stream;
                microfonoTono = contextoAudioTono.createMediaStreamSource(stream);
                microfonoTono.connect(analizadorTono);
                detectarTonoProceso();
                return true;
            } catch (e) {
                console.error("Micrófono no accesible para tono", e);
                detenerCapturaFrecuencia();
                return false;
            }
        }

        function detectarTonoProceso() {
            if (!analizadorTono) return;
            const buffer = new Float32Array(analizadorTono.fftSize);
            analizadorTono.getFloatTimeDomainData(buffer);
            const tono = calcularAutocorrelacion(buffer, contextoAudioTono.sampleRate);
            if (tono > 80 && tono < 500) frecuenciasCapturadas.push(tono);
            idAnimacionTono = requestAnimationFrame(detectarTonoProceso);
        }

        function detenerCapturaFrecuencia() {
            if (idAnimacionTono) cancelAnimationFrame(idAnimacionTono);
            idAnimacionTono = null;
            if (flujoMicrofonoTono) flujoMicrofonoTono.getTracks().forEach(pista => pista.stop());
            flujoMicrofonoTono = null;
            if (microfonoTono) { try { microfonoTono.disconnect(); } catch (e) {} }
            microfonoTono = null;
            if (contextoAudioTono) contextoAudioTono.close().catch(e => console.error("No se pudo cerrar el micrófono", e));
            contextoAudioTono = null;
            analizadorTono = null;
            muestrasFrecuenciaCapturadas = frecuenciasCapturadas.length;
            if (frecuenciasCapturadas.length === 0) return 0;
            
            frecuenciasCapturadas.sort((a, b) => a - b);
            const recortes = Math.floor(frecuenciasCapturadas.length * 0.1);
            const valoresUtiles = frecuenciasCapturadas.slice(recortes, frecuenciasCapturadas.length - recortes);
            if (!valoresUtiles.length) return 0;
            const mitad = Math.floor(valoresUtiles.length / 2);
            return valoresUtiles.length % 2
                ? valoresUtiles[mitad]
                : (valoresUtiles[mitad - 1] + valoresUtiles[mitad]) / 2;
        }

        function calcularAutocorrelacion(buffer, sampleRate) {
            let rms = 0;
            for (let i = 0; i < buffer.length; i++) rms += buffer[i] * buffer[i];
            rms = Math.sqrt(rms / buffer.length);
            if (rms < 0.01) return -1;
            let r1 = 0, r2 = buffer.length - 1, thres = 0.2;
            for (let i = 0; i < buffer.length / 2; i++) if (Math.abs(buffer[i]) < thres) { r1 = i; break; }
            for (let i = 1; i < buffer.length / 2; i++) if (Math.abs(buffer[buffer.length - i]) < thres) { r2 = buffer.length - i; break; }
            buffer = buffer.slice(r1, r2);
            let c = new Array(buffer.length).fill(0);
            for (let i = 0; i < buffer.length; i++) for (let j = 0; j < buffer.length - i; j++) c[i] = c[i] + buffer[j] * buffer[j + i];
            let d = 0; while (c[d] > c[d + 1]) d++;
            let maxval = -1, maxpos = -1;
            for (let i = d; i < buffer.length; i++) if (c[i] > maxval) { maxval = c[i]; maxpos = i; }
            return sampleRate / maxpos;
        }

        // ---------- Recuperar contraseña ----------
        function traducirErrorAuth(error) {
            const mensaje = String((error && error.message) || error || '');
            const espera = mensaje.match(/after (\d+) seconds?/i);
            if (espera) return `Espera ${espera[1]} segundos antes de pedir otro enlace.`;
            if (/rate limit|too many/i.test(mensaje)) return 'Se enviaron demasiados correos. Intenta de nuevo en un rato.';
            if (/should be different|same.*password/i.test(mensaje)) return 'La nueva contraseña debe ser distinta a la anterior.';
            if (/already registered|already been registered|already exists/i.test(mensaje)) return 'Este correo ya tiene cuenta. Inicia sesión.';
            if (/email address not authorized|recipient.*not authorized|not authorized.*email/i.test(mensaje)) {
                return 'Supabase rechazó el correo destinatario. Configura un proveedor SMTP propio en Authentication → SMTP Settings; el SMTP de prueba solo envía a correos del equipo del proyecto.';
            }
            if (/redirect.*(url|uri).*(not allowed|allow.?list|permitted)|not.*allowed.*redirect/i.test(mensaje)) {
                return 'La URL de retorno no está autorizada en Supabase. Agrega la URL de tu sitio en Authentication → URL Configuration → Redirect URLs.';
            }
            if (/database error|database.*saving.*user/i.test(mensaje)) {
                return 'Supabase no pudo guardar el perfil. Si ya tienes un perfil con ese correo, inicia sesión; si no, revisa los Logs de Postgres en Supabase para ver el detalle.';
            }
            if (/pwned|leaked|compromised/i.test(mensaje)) return 'Esa contraseña apareció en filtraciones de internet. Elige otra.';
            if (/(contain|include).*(character|upper|lower|digit)|characters?:/i.test(mensaje)) return 'La contraseña necesita 8 caracteres o más, con mayúscula, minúscula y número.';
            if (/at least|password should be|weak/i.test(mensaje)) return 'La contraseña necesita 8 caracteres o más, con mayúscula, minúscula y número.';
            if (/signups? not allowed|signup.*disabled/i.test(mensaje)) return 'Por ahora no se pueden crear cuentas nuevas.';
            if (/session.*missing|jwt|expired|invalid.*(token|link|grant)|otp/i.test(mensaje)) return 'El enlace ya no es válido. Pide uno nuevo.';
            if (/email.*(invalid|valid)|unable to validate email/i.test(mensaje)) return 'Ese correo no es válido.';
            if (/fetch|network|failed to load/i.test(mensaje)) return 'Sin conexión. Revisa tu internet e intenta de nuevo.';
            return 'No se pudo completar. Intenta de nuevo.';
        }

        // Las pantallas y funciones se cargan por partes: espera a que la app esté lista
        function cuandoAppLista(accion) {
            if (typeof cambiarPantalla === 'function' && typeof mostrarAlerta === 'function' && window.Companero) accion();
            else setTimeout(() => cuandoAppLista(accion), 80);
        }

        function limpiarEnlaceDeLaUrl() {
            if (window.location.hash || window.location.search) history.replaceState(null, '', URL_APP);
        }

        function ocupado(boton, texto) {
            if (!boton) return () => {};
            const original = boton.textContent;
            boton.disabled = true;
            boton.textContent = texto;
            return () => { boton.disabled = false; boton.textContent = original; };
        }

        function abrirPantallaNuevaContrasena() {
            if (pantallaNuevaContrasenaAbierta) return;
            pantallaNuevaContrasenaAbierta = true;
            cuandoAppLista(() => {
                cambiarPantalla('pantalla-nueva-pass');
                limpiarEnlaceDeLaUrl();
                const campo = document.getElementById('input-nueva-pass-1');
                if (campo) setTimeout(() => campo.focus(), 120);
            });
        }

        async function enviarCorreoRecuperacion() {
            const campo = document.getElementById('input-recuperar-correo');
            const correo = campo.value.trim().toLowerCase();
            const problemaCorreo = validarCorreo(correo);
            if (problemaCorreo) return mostrarAlerta(problemaCorreo, 'error');

            const listo = ocupado(document.querySelector('#pantalla-recuperar .btn-gigante'), 'Enviando…');
            let error = null;
            try {
                ({ error } = await _supabase.auth.resetPasswordForEmail(correo, { redirectTo: URL_APP }));
            } catch (e) {
                error = e;
            }
            listo();
            if (error) return mostrarAlerta(traducirErrorAuth(error), 'error');

            mostrarAlerta(`
                <b>Revisa tu correo 📬</b><br><br>
                Si <b>${escaparHTML(correo)}</b> tiene cuenta, te llegará un enlace para crear tu nueva contraseña.
                Puede tardar unos minutos; revisa también SPAM.
            `, 'info');
            campo.value = '';
            cambiarPantalla('pantalla-login');
        }

        async function guardarNuevaContrasena() {
            const campo1 = document.getElementById('input-nueva-pass-1');
            const campo2 = document.getElementById('input-nueva-pass-2');
            const pass1 = campo1.value;
            const pass2 = campo2.value;

            if (!pass1 || !pass2) return mostrarAlerta('Llena ambos campos.', 'error');
            const problema = validarContrasenaSegura(pass1);
            if (problema) return mostrarAlerta(problema, 'error');
            if (pass1 !== pass2) return mostrarAlerta('Las contraseñas no coinciden.', 'error');

            const listo = ocupado(document.querySelector('#pantalla-nueva-pass .btn-gigante'), 'Guardando…');
            try {
                // Sin la sesión que abre el enlace del correo no se puede cambiar la contraseña
                const { data: sesion } = await _supabase.auth.getSession();
                if (!sesion || !sesion.session) {
                    listo();
                    mostrarAlerta('El enlace ya no es válido. Pide uno nuevo.', 'error');
                    return cambiarPantalla('pantalla-recuperar');
                }

                const { data: authData, error: authError } = await _supabase.auth.updateUser({ password: pass1 });
                if (authError) { listo(); return mostrarAlerta(traducirErrorAuth(authError), 'error'); }

                // La contraseña solo la guarda Supabase Auth (cifrada); nunca se copia a otras tablas
                const correo = authData?.user?.email || '';

                listo();
                recuperacionPendiente = false;
                campo1.value = '';
                campo2.value = '';
                campo1.dispatchEvent(new Event('input'));
                sessionStorage.clear();
                const { error: errorCerrarSesion } = await _supabase.auth.signOut();
                if (errorCerrarSesion) console.error('[Recuperación] No se pudo cerrar la sesión:', errorCerrarSesion);
                cambiarTabLogin('docente');
                const campoCorreo = document.getElementById('docente-correo');
                if (campoCorreo && correo) campoCorreo.value = correo;
                cambiarPantalla('pantalla-login');
                mostrarAlerta(errorCerrarSesion
                    ? 'La contraseña se actualizó, pero no se pudo cerrar la sesión anterior. Vuelve a iniciar sesión.'
                    : '¡Listo! Ya puedes entrar con tu nueva contraseña.', errorCerrarSesion ? 'error' : 'exito');
            } catch (e) {
                listo();
                mostrarAlerta(traducirErrorAuth(e), 'error');
            }
        }

        _supabase.auth.onAuthStateChange(event => {
            if (event === 'PASSWORD_RECOVERY') {
                recuperacionPendiente = true;
                abrirPantallaNuevaContrasena();
            }
        });

        // Al abrir la app desde el enlace del correo
        if (enlaceCorreo.error) {
            cuandoAppLista(() => {
                limpiarEnlaceDeLaUrl();
                const expiro = /expired|otp|invalid|denied/i.test(enlaceCorreo.error + ' ' + enlaceCorreo.descripcion);
                cambiarPantalla('pantalla-recuperar');
                window.mostrarAviso(expiro
                    ? 'Ese enlace ya expiró o ya se usó. Pide uno nuevo aquí.'
                    : 'No se pudo abrir el enlace. Pide uno nuevo aquí.', 'error', 9000);
            });
        } else if (recuperacionPendiente) {
            _supabase.auth.getSession().then(({ data, error }) => {
                if (!recuperacionPendiente) return;
                if (!error && data?.session) {
                    abrirPantallaNuevaContrasena();
                    return;
                }
                recuperacionPendiente = false;
                cuandoAppLista(() => {
                    cambiarPantalla('pantalla-recuperar');
                    limpiarEnlaceDeLaUrl();
                    window.mostrarAviso('El enlace ya no es válido. Pide uno nuevo aquí.', 'error', 9000);
                });
            }).catch(error => {
                console.error('[Recuperación] No se pudo validar el enlace:', error);
                recuperacionPendiente = false;
                cuandoAppLista(() => {
                    cambiarPantalla('pantalla-recuperar');
                    limpiarEnlaceDeLaUrl();
                    window.mostrarAviso('No se pudo validar el enlace. Pide uno nuevo aquí.', 'error', 9000);
                });
            });
        }
