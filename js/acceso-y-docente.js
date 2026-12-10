// Las contraseñas las guarda Supabase Auth cifradas (bcrypt); la tabla "usuarios" ya no tiene contraseñas.
// El perfil del maestro lo crea la base al registrarse (ver supabase/registro-docente.sql).
async function registrarDocente() {
            const campos = ['reg-nombre', 'reg-escuela', 'reg-grupo', 'reg-correo', 'reg-pass'].map(id => document.getElementById(id));
            const [nombre, escuela, grupo] = campos.slice(0, 3).map(campo => textoLimpio(campo.value));
            const correo = textoLimpio(campos[3].value).toLowerCase();
            const contrasena = campos[4].value;

            if (!nombre || !correo || !contrasena || !escuela || !grupo) {
                return mostrarAlerta('Completa todos los campos.', 'error');
            }
            const problema = validarNombrePersona(nombre, 'Tu nombre') || validarNombreEscuelaGrupo(escuela, 'La escuela') ||
                validarNombreEscuelaGrupo(grupo, 'El grupo') || validarCorreo(correo) || validarContrasenaSegura(contrasena, correo);
            if (problema) return mostrarAlerta(problema, 'error');

            const boton = document.querySelector('#pantalla-registro .btn-gigante');
            if (boton) boton.disabled = true;
            try {
                const { data: authData, error: authError } = await _supabase.auth.signUp({
                    email: correo, password: contrasena,
                    options: { emailRedirectTo: URL_APP, data: { rol: 'docente', nombre, escuela, grupo } }
                });
                if (authError) {
                    console.error('[Registro docente] Supabase rechazó el registro:', authError);
                    return mostrarAlerta(traducirErrorAuth(authError), 'error');
                }
                if (authData.user && authData.user.identities && authData.user.identities.length === 0) {
                    return mostrarAlerta('Este correo ya tiene cuenta. Inicia sesión.', 'error');
                }
            } catch (error) {
                console.error('[Registro docente] No se pudo completar el registro:', error);
                return mostrarAlerta(traducirErrorAuth(error), 'error');
            } finally {
                if (boton) boton.disabled = false;
            }

            mostrarAlerta(`
                <b>¡Ya casi! 📬</b><br><br>
                Te enviamos un correo a <b>${escaparHTML(correo)}</b>.<br>
                Abre el enlace para activar tu cuenta (revisa también SPAM) y luego inicia sesión.
            `, 'info');

            campos.forEach(campo => { campo.value = ''; campo.dispatchEvent(new Event('input')); });
            cambiarPantalla('pantalla-login');
        }

        async function loginDocente() {
            const correo = textoLimpio(document.getElementById('docente-correo').value).toLowerCase();
            const contrasena = document.getElementById('docente-pass').value;

            if (!correo || !contrasena) return mostrarAlerta('Ingresa tu correo y contraseña.', 'error');
            const errorCorreo = validarCorreo(correo);
            if (errorCorreo) return mostrarAlerta(errorCorreo, 'error');

            const { data: authData, error: authError } = await _supabase.auth.signInWithPassword({ email: correo, password: contrasena });
            if (authError) {
                if (authError.message.includes('Email not confirmed')) {
                    return mostrarAlerta('Aún no activas tu cuenta. Abre el enlace que te enviamos por correo (revisa SPAM).', 'error');
                }
                if (/rate limit|too many/i.test(authError.message)) return mostrarAlerta(traducirErrorAuth(authError), 'error');
                return mostrarAlerta('Correo o contraseña incorrectos.', 'error');
            }

            // El perfil se busca por la cuenta con sesión (no por el correo escrito)
            const idCuenta = authData?.user?.id;
            const { data, error } = await _supabase.from('usuarios').select('id_usuario, nombre').eq('auth_id', idCuenta).eq('rol', 'docente').maybeSingle();
            if (error || !data) {
                await _supabase.auth.signOut();
                return mostrarAlerta('No encontramos tu perfil de maestro. Si acabas de crear la cuenta, abre primero el enlace del correo.', 'error');
            }

            sessionStorage.clear();
            sessionStorage.setItem('tipo_portal', 'docente');
            sessionStorage.setItem('id_docente', data.id_usuario);
            sessionStorage.setItem('nombre_docente', data.nombre);
            document.getElementById('docente-pass').value = '';
            const primerNombre = String(data.nombre || '').trim().split(/\s+/)[0];
            document.getElementById('saludo-docente').innerText = primerNombre ? `¡Hola, ${primerNombre}! 👋` : '¡Hola! 👋';

            cambiarPantalla('pantalla-maestro');
            await cargarEstructuraDocente();
        }

        // Las funciones de administración solo funcionan con un maestro con sesión iniciada.
        // (La base también lo exige: sin sesión no se puede leer ni cambiar nada.)
        async function exigirSesionDocente() {
            const idDocente = sessionStorage.getItem('id_docente');
            const { data } = await _supabase.auth.getSession();
            if (idDocente && sessionStorage.getItem('tipo_portal') === 'docente' && data?.session) return idDocente;
            cerrarSesion();
            mostrarAlerta('Tu sesión terminó. Vuelve a entrar con tu correo y contraseña.', 'error');
            return null;
        }

        // Revisa y limpia el nombre que escribió el maestro; muestra el problema si lo hay
        function nombreValido(valor, tipo) {
            const limpio = textoLimpio(valor);
            const problema = tipo === 'alumno'
                ? validarNombrePersona(limpio, 'El nombre del alumno')
                : validarNombreEscuelaGrupo(limpio, tipo === 'escuela' ? 'El nombre de la escuela' : 'El nombre del grupo');
            if (problema) { mostrarAlerta(problema, 'error'); return null; }
            if (tipo !== 'alumno' && [ESCUELA_SIN_NOMBRE, GRUPO_SIN_NOMBRE, 'General'].includes(limpio)) {
                mostrarAlerta('Ese nombre está reservado. Elige otro.', 'error'); return null;
            }
            return limpio;
        }

        function cerrarSesion() {
            sessionStorage.clear();
            _supabase.auth.signOut();
            cambiarPantalla('pantalla-login');
        }

        // Alumnos guardados sin escuela o sin grupo (vacío en la base) se muestran con estos nombres
        const ESCUELA_SIN_NOMBRE = 'Escuela No Asignada';
        const GRUPO_SIN_NOMBRE = 'Grupo No Asignado';
        let alumnosPorGrupo = {};
        let escuelaDelMaestro = null;
        let grupoDelMaestro = null;

        function filtrarCampo(consulta, campo, valor, nombreVacio) {
            if (valor === nombreVacio) return consulta.or(`${campo}.is.null,${campo}.eq."${nombreVacio}"`);
            return consulta.eq(campo, valor);
        }

        async function cargarEstructuraDocente(escuelaForzar = null, grupoForzar = null) {
            if (!await exigirSesionDocente()) return;
            const idDocente = sessionStorage.getItem('id_docente');
            if (!idDocente) { cerrarSesion(); return; }

            const [{ data: maestro, error: errorMaestro }, { data: alumnos, error: errorAlumnos }] = await Promise.all([
                _supabase.from('usuarios').select('escuela, grupo').eq('id_usuario', idDocente).single(),
                _supabase.from('usuarios').select('escuela, grupo').eq('id_docente', idDocente).eq('rol', 'alumno')
            ]);
            if (errorMaestro || errorAlumnos) {
                const detalle = (errorAlumnos || errorMaestro).message || '';
                mostrarAlerta('No se pudieron cargar tus grupos. Revisa tu conexión e intenta de nuevo. ' + escaparHTML(detalle), 'error');
            }

            escuelasYGrupos = {};
            alumnosPorGrupo = {};
            escuelaDelMaestro = maestro ? (maestro.escuela || ESCUELA_SIN_NOMBRE) : null;
            grupoDelMaestro = maestro ? (maestro.grupo || GRUPO_SIN_NOMBRE) : null;

            if (maestro && (maestro.escuela || maestro.grupo)) {
                if (!escuelasYGrupos[escuelaDelMaestro]) escuelasYGrupos[escuelaDelMaestro] = new Set();
                escuelasYGrupos[escuelaDelMaestro].add(grupoDelMaestro);
            }
            if (alumnos) {
                alumnos.forEach(a => {
                    const esc = a.escuela || ESCUELA_SIN_NOMBRE; const grp = a.grupo || GRUPO_SIN_NOMBRE;
                    if(!escuelasYGrupos[esc]) escuelasYGrupos[esc] = new Set();
                    escuelasYGrupos[esc].add(grp);
                    const clave = esc + '||' + grp;
                    alumnosPorGrupo[clave] = (alumnosPorGrupo[clave] || 0) + 1;
                });
            }
            if (Object.keys(escuelasYGrupos).length === 0) escuelasYGrupos['Principal'] = new Set(['General']);

            const selEscuela = document.getElementById('select-escuela-docente');
            selEscuela.innerHTML = '';

            Object.keys(escuelasYGrupos).forEach(esc => {
                const opt = document.createElement('option');
                opt.value = esc; opt.text = esc; selEscuela.add(opt);
            });

            // Al entrar se abre la escuela del maestro (antes quedaba la primera de la lista)
            if (escuelaForzar && escuelasYGrupos[escuelaForzar]) selEscuela.value = escuelaForzar;
            else if (escuelaDelMaestro && escuelasYGrupos[escuelaDelMaestro]) selEscuela.value = escuelaDelMaestro;
            cambiarEscuela(grupoForzar);
        }

        function cambiarEscuela(grupoForzar = null) {
            const selEscuela = document.getElementById('select-escuela-docente').value;
            const selGrupo = document.getElementById('select-grupo-docente');
            selGrupo.innerHTML = '';

            const opcionInicial = document.createElement('option');
            opcionInicial.value = '';
            opcionInicial.text = 'Selecciona un grupo';
            opcionInicial.disabled = true;
            opcionInicial.selected = true;
            selGrupo.add(opcionInicial);

            const grupos = selEscuela && escuelasYGrupos[selEscuela] ? [...escuelasYGrupos[selEscuela]].filter(grp => grp !== 'General') : [];
            grupos.forEach(grp => {
                const cantidad = alumnosPorGrupo[selEscuela + '||' + grp] || 0;
                const opt = document.createElement('option');
                opt.value = grp;
                opt.text = `${grp} · ${cantidad} alumno${cantidad !== 1 ? 's' : ''}`;
                selGrupo.add(opt);
            });
            // Antes el grupo quedaba en "Selecciona un grupo" y la tabla salía vacía al entrar.
            // Ahora se abre solo: el grupo pedido, el del maestro o el primero que tenga alumnos.
            const conAlumnos = grupos.find(grp => alumnosPorGrupo[selEscuela + '||' + grp]);
            const elegido = [grupoForzar, grupoDelMaestro, conAlumnos, grupos[0]].find(grp => grp && grp !== 'General' && grupos.includes(grp));
            if (elegido) selGrupo.value = elegido;
            cargarAlumnos();
        }

        async function cargarAlumnos() {
            const idDocente = sessionStorage.getItem('id_docente');
            if (!idDocente) return;

            const selEscuela = document.getElementById('select-escuela-docente').value;
            const selGrupo = document.getElementById('select-grupo-docente').value;
            const tbody = document.getElementById('tabla-alumnos-body');
            const titulo = document.getElementById('titulo-alumnos');
            const contador = document.getElementById('contador-alumnos');
            tbody.innerHTML = '';
            titulo.innerText = selGrupo ? `Alumnos de ${selGrupo}` : 'Alumnos';
            contador.classList.add('oculta');
            const mensaje = texto => { tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: #94a3b8; padding: 20px;">${texto}</td></tr>`; };

            if (!selEscuela) return mensaje('Crea una escuela con el botón + junto a «Escuela».');
            if (!selGrupo) return mensaje('Crea un grupo con el botón + junto a «Grupo» y luego agrega a tus alumnos.');

            let consulta = _supabase.from('usuarios').select('*').eq('id_docente', idDocente).eq('rol', 'alumno');
            consulta = filtrarCampo(consulta, 'escuela', selEscuela, ESCUELA_SIN_NOMBRE);
            consulta = filtrarCampo(consulta, 'grupo', selGrupo, GRUPO_SIN_NOMBRE);
            const { data, error } = await consulta;
            if (error) return mensaje('No se pudieron cargar los alumnos. Revisa tu conexión e intenta de nuevo.');
            if (!data || data.length === 0) return mensaje('Aún no hay alumnos en este grupo. Usa «Agregar alumno».');
            contador.innerText = `${data.length} alumno${data.length !== 1 ? 's' : ''}`;
            contador.classList.remove('oculta');

            const ids = data.map(a => a.id_usuario);
            let [{ data: sesiones, error: errorSesiones }, { data: rachas }] = await Promise.all([
                _supabase.from('sesiones_lectura').select('id_usuario, ppm, palabras, segundos, fecha').in('id_usuario', ids),
                _supabase.from('rachas').select('id_usuario, dias_consecutivos, ultima_lectura').in('id_usuario', ids)
            ]);
            // Si aún no se corrió supabase/grados-y-lecturas.sql, se leen solo las PPM
            if (errorSesiones) ({ data: sesiones } = await _supabase.from('sesiones_lectura').select('id_usuario, ppm, fecha').in('id_usuario', ids));
            let requierenApoyo = 0;

            const filas = document.createDocumentFragment();
            data.forEach(alumno => {
                const propias = (sesiones || []).filter(s => s.id_usuario === alumno.id_usuario);
                const { medida, nivel } = evaluarFluidez(propias, alumno.grado);
                const ppm = medida ? medida.ppm : 0;
                if (nivel && nivel.clave === 'apoyo') requierenApoyo++;
                const racha = (rachas || []).find(r => r.id_usuario === alumno.id_usuario);
                const dias = racha ? calcularRachaVisual(parseInt(racha.dias_consecutivos), racha.ultima_lectura) : 0;

                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td data-label="Alumno"><strong>${escaparHTML(alumno.nombre)}</strong><small class="dato-grado${alumno.grado ? '' : ' sin-grado'}">${escaparHTML(textoGrado(alumno.grado))}</small></td>
                    <td data-label="Código familiar"><span class="codigo-badge">${escaparHTML(alumno.codigo_acceso)}</span></td>
                    <td data-label="Velocidad" class="texto-cian">${medida ? `${ppm} PPM` : 'Sin lecturas'}${etiquetaFluidezHTML(nivel, medida && medida.preliminar)}</td>
                    <td data-label="Racha">🔥 ${dias} día${dias !== 1 ? 's' : ''}</td>
                    <td data-label="Acciones"><div class="acciones-alumno"></div></td>`;
                const acciones = tr.querySelector('.acciones-alumno');
                [
                    ['✎ Editar', '', () => editarAlumno(alumno)],
                    ['🎓 Grado del grupo', '', () => cambiarGradoAlumno(alumno, selEscuela, selGrupo)],
                    ['⇄ Cambiar de grupo', 'btn-fila-mover', () => cambiarAlumnoDeGrupo(alumno, selEscuela, selGrupo)],
                    ['🔑 Nuevo código', '', () => cambiarCodigoAlumno(alumno)],
                    ['Eliminar', 'btn-fila-eliminar', () => eliminarAlumno(alumno.id_usuario)]
                ].forEach(([texto, clase, accion]) => {
                    const boton = document.createElement('button');
                    boton.type = 'button';
                    boton.className = ('btn-texto btn-fila-alumno ' + clase).trim();
                    boton.textContent = texto;
                    boton.addEventListener('click', accion);
                    acciones.appendChild(boton);
                });
                filas.appendChild(tr);
            });
            tbody.appendChild(filas);
            if (requierenApoyo) contador.innerText += ` · ${requierenApoyo} requiere${requierenApoyo !== 1 ? 'n' : ''} apoyo`;
        }

        function opcionesGrado(seleccionado) {
            return [1, 2, 3, 4, 5, 6].map(g => `<option value="${g}"${Number(seleccionado) === g ? ' selected' : ''}>${g}° grado</option>`).join('');
        }

        // Grado sugerido a partir del nombre del grupo ("2°B" → 2)
        function gradoDesdeGrupo(grupo) {
            const coincidencia = String(grupo || '').trim().match(/^([1-6])(?!\d)/);
            return coincidencia ? Number(coincidencia[1]) : null;
        }

        function nombreGrupoParaGrado(grupo, grado) {
            const nombre = textoLimpio(grupo);
            const coincidencia = nombre.match(/^([1-6])(\s*(?:°|º|to|ro|do|er)?\s*)(.*)$/i);
            if (!coincidencia) return `${grado}° ${nombre}`;
            return `${grado}${coincidencia[2] || '°'}${coincidencia[3]}`;
        }

        // El grado y el nombre del grupo se actualizan juntos para que todo el grupo use el contenido correcto.
        function cambiarGradoAlumno(alumno, escuela, grupo) {
            const gradoActual = gradoDesdeGrupo(grupo) || gradoValido(alumno.grado) || 1;
            const cantidadAlumnos = alumnosPorGrupo[`${escuela}||${grupo}`] || 1;
            mostrarConfirmacion(
                `Grado escolar de todo el grupo <b>${escaparHTML(grupo)}</b>:<br><br>` +
                `<select id="select-grado-alumno" class="input-form">${opcionesGrado(gradoActual)}</select>` +
                `<p>El grupo cambiará a <strong id="preview-nombre-grupo-grado"></strong>.</p>` +
                `<small>Se actualizarán los ${cantidadAlumnos} alumnos. Si eliges otro grado, empezarán sus lecturas y palabras desde el inicio. El historial de velocidad y las rachas se conservarán.</small>`,
                async function() {
                    const grado = Number(document.getElementById('select-grado-alumno').value);
                    if (!gradoValido(grado)) return;
                    const idDocente = await exigirSesionDocente();
                    if (!idDocente) return;
                    const nombreGrupoNuevo = grado === gradoActual ? grupo : nombreGrupoParaGrado(grupo, grado);
                    const gruposEscuela = escuelasYGrupos[escuela] || new Set();
                    const grupoDuplicado = [...gruposEscuela].some(nombre =>
                        nombre !== grupo && nombre.toLocaleLowerCase() === nombreGrupoNuevo.toLocaleLowerCase()
                    );
                    if (grupoDuplicado) {
                        return mostrarAlerta(`Ya existe el grupo <b>${escaparHTML(nombreGrupoNuevo)}</b> en esta escuela. No se modificó ningún alumno.`, 'error');
                    }
                    const problemaNombre = validarNombreEscuelaGrupo(nombreGrupoNuevo, 'El nombre del grupo');
                    if (problemaNombre) return mostrarAlerta(problemaNombre, 'error');

                    const reiniciarProgreso = grado !== gradoActual;
                    let consulta = _supabase.from('usuarios')
                        .update({
                            grado,
                            grupo: valorParaBase(nombreGrupoNuevo, GRUPO_SIN_NOMBRE),
                            ...(reiniciarProgreso ? {
                                progreso_facil: 0,
                                progreso_medio: 0,
                                progreso_avanzado: 0,
                                lecturas_facil: 0,
                                lecturas_medio: 0,
                                lecturas_avanzado: 0
                            } : {})
                        })
                        .eq('id_docente', idDocente)
                        .eq('rol', 'alumno');
                    consulta = filtrarCampo(filtrarCampo(consulta, 'escuela', escuela, ESCUELA_SIN_NOMBRE), 'grupo', grupo, GRUPO_SIN_NOMBRE);
                    const { data: alumnosActualizados, error } = await consulta.select('id_usuario');
                    if (error) {
                        return mostrarAlerta(/grado|progreso_(facil|medio|avanzado)|lecturas_(facil|medio|avanzado)/i.test(error.message || '')
                            ? 'Falta preparar la base de datos: corre el archivo supabase/grados-y-lecturas.sql en Supabase.'
                            : 'No se pudo actualizar el grado del grupo. ' + escaparHTML(error.message || ''), 'error');
                    }
                    if (!alumnosActualizados?.length) {
                        mostrarAlerta('No encontramos alumnos actuales en este grupo. No se aplicaron cambios.', 'error');
                        await cargarEstructuraDocente(escuela, grupo);
                        return;
                    }

                    if (nombreGrupoNuevo !== grupo && escuelaDelMaestro === escuela && grupoDelMaestro === grupo) {
                        let consultaDocente = _supabase.from('usuarios').update({ grupo: nombreGrupoNuevo }).eq('id_usuario', idDocente);
                        consultaDocente = filtrarCampo(
                            filtrarCampo(consultaDocente, 'escuela', escuela, ESCUELA_SIN_NOMBRE),
                            'grupo',
                            grupo,
                            GRUPO_SIN_NOMBRE
                        );
                        const { data: docenteActualizado, error: errorDocente } = await consultaDocente.select('id_usuario');
                        if (errorDocente || !docenteActualizado?.length) {
                            const detalle = errorDocente?.message || 'No se encontró el perfil docente con el grupo anterior.';
                            mostrarAlerta(`Los alumnos ya se actualizaron, pero no se pudo cambiar el grupo del perfil docente. ${escaparHTML(detalle)}`, 'error');
                            await cargarEstructuraDocente(escuela, grupo);
                            return;
                        }
                    }

                    mostrarAlerta(`Todo el grupo quedó en ${grado}° grado${nombreGrupoNuevo !== grupo ? ` y ahora se llama ${escaparHTML(nombreGrupoNuevo)}` : ''}.`, 'exito');
                    await cargarEstructuraDocente(escuela, nombreGrupoNuevo);
                }
            );
            const selectorGrado = document.getElementById('select-grado-alumno');
            const vistaGrupo = document.getElementById('preview-nombre-grupo-grado');
            const actualizarVistaGrupo = () => {
                const grado = Number(selectorGrado.value);
                vistaGrupo.textContent = grado === gradoActual ? grupo : nombreGrupoParaGrado(grupo, grado);
            };
            selectorGrado.addEventListener('change', actualizarVistaGrupo);
            actualizarVistaGrupo();
        }

        function editarAlumno(alumno) {
            const idDocente = sessionStorage.getItem('id_docente');
            const selEscuela = document.getElementById('select-escuela-docente').value;
            const selGrupo = document.getElementById('select-grupo-docente').value;
            abrirModalCustom("Editar alumno", "Nombre completo del alumno", async function(nuevoNombre) {
                if (!textoLimpio(nuevoNombre) || textoLimpio(nuevoNombre) === alumno.nombre) return;
                const nombre = nombreValido(nuevoNombre, 'alumno');
                if (!nombre || !await exigirSesionDocente()) return;
                const { error } = await _supabase.from('usuarios').update({ nombre }).eq('id_usuario', alumno.id_usuario).eq('id_docente', idDocente);
                if (error) return mostrarAlerta('Error al actualizar al alumno: ' + escaparHTML(error.message), 'error');
                mostrarAlerta('¡Los datos del alumno se actualizaron!', 'exito');
                await cargarEstructuraDocente(selEscuela, selGrupo);
            });
            const entrada = document.getElementById('modal-input-texto');
            entrada.value = alumno.nombre;
            entrada.select();
        }

        // Por si un código se compartió de más: el anterior deja de funcionar al instante
        function cambiarCodigoAlumno(alumno) {
            mostrarConfirmacion(
                `¿Dar un código nuevo a <b>${escaparHTML(alumno.nombre)}</b>?<br><br>El código <b>${escaparHTML(alumno.codigo_acceso)}</b> dejará de funcionar. Su progreso no cambia.`,
                async function() {
                    if (!await exigirSesionDocente()) return;
                    const { data: codigo, error } = await _supabase.rpc('docente_nuevo_codigo', { p_id_alumno: String(alumno.id_usuario) });
                    if (error || !codigo) return mostrarAlerta('No se pudo cambiar el código. ' + escaparHTML(error?.message || ''), 'error');
                    mostrarAlerta(`El nuevo código de <b>${escaparHTML(alumno.nombre)}</b> es:<br><br><span style="font-size:1.8rem; letter-spacing:3px; background:#f1f5f9; padding:5px 15px; border-radius:8px;">${escaparHTML(codigo)}</span>`, 'exito');
                    await cargarAlumnos();
                }
            );
        }

        function cambiarAlumnoDeGrupo(alumno, escuela, grupoActual) {
            const destinos = [...(escuelasYGrupos[escuela] || [])].filter(g => g !== 'General' && g !== grupoActual);
            if (destinos.length === 0) return mostrarAlerta('No hay otro grupo en esta escuela. Crea uno con el botón + junto a "Grupo" y vuelve a intentarlo.', 'error');
            const opciones = destinos.map(g => `<option value="${escaparHTML(g)}">${escaparHTML(g)}</option>`).join('');
            mostrarConfirmacion(
                `Mover a <b>${escaparHTML(alumno.nombre)}</b> de <b>${escaparHTML(grupoActual)}</b> a:<br><br>` +
                `<select id="select-grupo-destino" class="input-form">${opciones}</select><br>` +
                `Si el nombre del grupo indica otro grado (por ejemplo, 6to A), también se actualizará el grado y comenzarán de nuevo sus lecturas y palabras. Su código, racha e historial de velocidad se conservan.`,
                async function() {
                    const destino = document.getElementById('select-grupo-destino').value;
                    const gradoDestino = gradoDesdeGrupo(destino);
                    const gradoActual = gradoValido(alumno.grado);
                    const cambiaGrado = gradoDestino !== null && gradoDestino !== gradoActual;
                    const idDocente = await exigirSesionDocente();
                    if (!idDocente) return;
                    const cambios = {
                        grupo: valorParaBase(destino, GRUPO_SIN_NOMBRE),
                        ...(gradoDestino !== null ? { grado: gradoDestino } : {}),
                        ...(cambiaGrado ? {
                            progreso_facil: 0,
                            progreso_medio: 0,
                            progreso_avanzado: 0,
                            lecturas_facil: 0,
                            lecturas_medio: 0,
                            lecturas_avanzado: 0
                        } : {})
                    };
                    const consulta = _supabase.from('usuarios').update(cambios).eq('id_usuario', alumno.id_usuario).eq('id_docente', idDocente);
                    const { data: alumnoMovido, error } = await filtrarCampo(consulta, 'escuela', escuela, ESCUELA_SIN_NOMBRE).select('id_usuario');
                    if (error) {
                        return mostrarAlerta(/grado|progreso_(facil|medio|avanzado)|lecturas_(facil|medio|avanzado)/i.test(error.message || '')
                            ? 'Falta preparar la base de datos: corre el archivo supabase/grados-y-lecturas.sql en Supabase.'
                            : 'Error al cambiar de grupo: ' + escaparHTML(error.message || ''), 'error');
                    }
                    if (!alumnoMovido?.length) {
                        return mostrarAlerta('No se pudo mover al alumno porque ya no pertenece al grupo seleccionado. Actualiza la lista e inténtalo de nuevo.', 'error');
                    }
                    const mensajeGrado = cambiaGrado
                        ? ` También quedó en ${gradoDestino}° grado y comenzó de nuevo sus lecturas y palabras.`
                        : '';
                    mostrarAlerta(`<b>${escaparHTML(alumno.nombre)}</b> ahora está en <b>${escaparHTML(destino)}</b>.${mensajeGrado}`, 'exito');
                    await cargarEstructuraDocente(escuela, grupoActual);
                }
            );
        }

        function crearNuevaEscuela() {
            abrirModalCustom("Agregar Escuela Nueva", "Nombre de la escuela", async function(nuevaEscuela) {
                if (!textoLimpio(nuevaEscuela)) return;
                const nombreLimpio = nombreValido(nuevaEscuela, 'escuela');
                if (!nombreLimpio) return;
                if (escuelasYGrupos[nombreLimpio]) return mostrarAlerta('Ya tienes una escuela con ese nombre.', 'error');
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;
                const { error } = await _supabase.from('usuarios').update({ escuela: nombreLimpio, grupo: 'General' }).eq('id_usuario', idDocente);
                if (error) return mostrarAlerta('Error al agregar la escuela: ' + escaparHTML(error.message), 'error');
                await cargarEstructuraDocente(nombreLimpio, 'General');
            });
        }

        function crearNuevoGrupo() {
            const selEscuela = document.getElementById('select-escuela-docente').value;
            if(!selEscuela) return mostrarAlerta('Primero debes crear o seleccionar una escuela.', 'error');

            abrirModalCustom("Agregar Grupo Nuevo", `Para la escuela: ${selEscuela}`, async function(nuevoGrupo) {
                if (!textoLimpio(nuevoGrupo)) return;
                const nombreLimpio = nombreValido(nuevoGrupo, 'grupo');
                if (!nombreLimpio) return;
                if (escuelasYGrupos[selEscuela] && escuelasYGrupos[selEscuela].has(nombreLimpio)) return mostrarAlerta('Ya existe un grupo con ese nombre en esta escuela.', 'error');
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;
                const { error } = await _supabase.from('usuarios').update({ escuela: valorParaBase(selEscuela, ESCUELA_SIN_NOMBRE), grupo: nombreLimpio }).eq('id_usuario', idDocente);
                if (error) return mostrarAlerta('Error al agregar el grupo: ' + escaparHTML(error.message), 'error');
                await cargarEstructuraDocente(selEscuela, nombreLimpio);
            });
        }

        let escuelaAdministracionAbierta = null;

        function crearBotonMenuAdministracion(texto, clase, accion) {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = clase;
            boton.textContent = texto;
            boton.addEventListener('click', function(event) {
                event.stopPropagation();
                accion();
            });
            return boton;
        }

        function renderizarMenuAdministracion() {
            const contenido = document.getElementById('menu-administracion-contenido');
            contenido.replaceChildren();

            if (escuelaAdministracionAbierta === null) {
                const encabezado = document.createElement('div');
                encabezado.className = 'menu-vista-encabezado';
                encabezado.innerHTML = '<span class="menu-vista-kicker">ADMINISTRACIÓN</span><strong>Selecciona una escuela</strong><span>Elige una para ver sus opciones y grupos.</span>';
                contenido.appendChild(encabezado);

                const listaEscuelas = document.createElement('div');
                listaEscuelas.className = 'menu-lista-escuelas';
                Object.entries(escuelasYGrupos).forEach(([escuela, grupos]) => {
                    const botonEscuela = crearBotonMenuAdministracion('', 'menu-escuela-item', function() {
                        escuelaAdministracionAbierta = escuela;
                        renderizarMenuAdministracion();
                    });
                    const icono = document.createElement('span');
                    icono.className = 'menu-escuela-icono';
                    icono.textContent = '🏫';
                    const detalles = document.createElement('span');
                    detalles.className = 'menu-escuela-detalles';
                    const nombre = document.createElement('strong');
                    nombre.textContent = escuela;
                    const cantidadGrupos = [...grupos].filter(grupo => grupo !== 'General').length;
                    const resumen = document.createElement('small');
                    resumen.textContent = `${cantidadGrupos} ${cantidadGrupos === 1 ? 'grupo' : 'grupos'}`;
                    const flecha = document.createElement('span');
                    flecha.className = 'menu-escuela-flecha';
                    flecha.textContent = '›';
                    detalles.append(nombre, resumen);
                    botonEscuela.append(icono, detalles, flecha);
                    listaEscuelas.appendChild(botonEscuela);
                });
                contenido.appendChild(listaEscuelas);
                return;
            }

            const escuela = escuelaAdministracionAbierta;
            const grupos = escuelasYGrupos[escuela];
            if (!grupos) {
                escuelaAdministracionAbierta = null;
                renderizarMenuAdministracion();
                return;
            }

            const volver = crearBotonMenuAdministracion('‹ Todas las escuelas', 'menu-volver', function() {
                escuelaAdministracionAbierta = null;
                renderizarMenuAdministracion();
            });
            contenido.appendChild(volver);

            const encabezadoEscuela = document.createElement('div');
            encabezadoEscuela.className = 'menu-vista-encabezado menu-vista-escuela';
            const etiqueta = document.createElement('span');
            etiqueta.className = 'menu-vista-kicker';
            etiqueta.textContent = 'ESCUELA';
            const nombreEscuela = document.createElement('strong');
            nombreEscuela.textContent = escuela;
            encabezadoEscuela.append(etiqueta, nombreEscuela);
            contenido.appendChild(encabezadoEscuela);

            const accionesEscuela = document.createElement('div');
            accionesEscuela.className = 'menu-acciones-escuela';
            accionesEscuela.append(
                crearBotonMenuAdministracion('✎  Cambiar nombre de escuela', 'menu-accion-boton', () => editarEscuelaActual(escuela)),
                crearBotonMenuAdministracion('×  Eliminar escuela, grupos y alumnos', 'menu-accion-boton menu-accion-peligro', () => eliminarEscuelaActual(escuela))
            );
            contenido.appendChild(accionesEscuela);

            const cabeceraGrupos = document.createElement('div');
            cabeceraGrupos.className = 'menu-grupos-encabezado';
            const tituloGrupos = document.createElement('strong');
            tituloGrupos.textContent = 'Grupos de esta escuela';
            const gruposVisibles = [...grupos].filter(grupo => grupo !== 'General');
            const contador = document.createElement('span');
            contador.textContent = String(gruposVisibles.length);
            cabeceraGrupos.append(tituloGrupos, contador);
            contenido.appendChild(cabeceraGrupos);

            if (gruposVisibles.length === 0) {
                const vacio = document.createElement('p');
                vacio.className = 'menu-grupos-vacio';
                vacio.textContent = 'Todavía no hay grupos creados en esta escuela.';
                contenido.appendChild(vacio);
                return;
            }

            const listaGrupos = document.createElement('div');
            listaGrupos.className = 'menu-lista-grupos';
            gruposVisibles.forEach(grupo => {
                const fila = document.createElement('div');
                fila.className = 'menu-grupo-fila';
                const nombre = document.createElement('span');
                nombre.className = 'menu-grupo-nombre';
                nombre.textContent = grupo;
                const acciones = document.createElement('div');
                acciones.className = 'menu-grupo-acciones';
                const editar = crearBotonMenuAdministracion('✎', 'menu-grupo-accion', () => editarGrupoActual(escuela, grupo));
                editar.title = `Cambiar nombre de ${grupo}`;
                editar.setAttribute('aria-label', `Cambiar nombre de ${grupo}`);
                const eliminar = crearBotonMenuAdministracion('×', 'menu-grupo-accion menu-accion-peligro', () => eliminarGrupoActual(escuela, grupo));
                eliminar.title = `Eliminar ${grupo}`;
                eliminar.setAttribute('aria-label', `Eliminar ${grupo}`);
                acciones.append(editar, eliminar);
                fila.append(nombre, acciones);
                listaGrupos.appendChild(fila);
            });
            contenido.appendChild(listaGrupos);
        }

        function toggleMenuAdministracion() {
            const menu = document.getElementById('menu-administracion');
            const boton = document.querySelector('button[onclick="toggleMenuAdministracion()"]');
            const estaAbierto = menu.classList.contains('oculta');
            if (estaAbierto) {
                escuelaAdministracionAbierta = null;
                renderizarMenuAdministracion();
                menu.classList.remove('oculta');
            } else {
                menu.classList.add('oculta');
            }
            boton.setAttribute('aria-expanded', String(estaAbierto));
        }
        document.addEventListener('click', function(event) {
            const menu = document.getElementById('menu-administracion');
            const btn = event.target.closest('button[onclick="toggleMenuAdministracion()"]');
            if (!btn && menu && !menu.contains(event.target)) {
                menu.classList.add('oculta');
                document.querySelector('button[onclick="toggleMenuAdministracion()"]').setAttribute('aria-expanded', 'false');
            }
        });

        function cerrarMenuAdministracion() {
            document.getElementById('menu-administracion').classList.add('oculta');
            document.querySelector('button[onclick="toggleMenuAdministracion()"]').setAttribute('aria-expanded', 'false');
        }

        function editarGrupoActual(escuelaObjetivo = null, grupoObjetivo = null) {
            cerrarMenuAdministracion();
            const grupoAntiguo = grupoObjetivo || document.getElementById('select-grupo-docente').value;
            const escuelaActual = escuelaObjetivo || document.getElementById('select-escuela-docente').value;

            if (grupoAntiguo === 'General') return mostrarAlerta("El grupo 'General' está protegido por el sistema y no se puede editar.", 'error');
            if (!grupoAntiguo || !escuelaActual || !escuelasYGrupos[escuelaActual]) return mostrarAlerta('Selecciona un grupo válido para actualizar.', 'error');

            abrirModalCustom("Renombrar Grupo", `Nuevo nombre para "${grupoAntiguo}"`, async function(nuevoNombre) {
                if (!textoLimpio(nuevoNombre)) return;
                const nombreLimpio = nombreValido(nuevoNombre, 'grupo');
                if (!nombreLimpio) return;
                if (escuelasYGrupos[escuelaActual].has(nombreLimpio)) return mostrarAlerta('Ya existe un grupo con ese nombre en esta escuela.', 'error');
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;

                const { error: alumnosError } = await _supabase.from('usuarios').update({ grupo: nombreLimpio }).eq('id_docente', idDocente).eq('escuela', escuelaActual).eq('grupo', grupoAntiguo).eq('rol', 'alumno');
                if (alumnosError) return mostrarAlerta('Error al actualizar el grupo: ' + escaparHTML(alumnosError.message), 'error');
                const { error: docenteError } = await _supabase.from('usuarios').update({ grupo: nombreLimpio }).eq('id_usuario', idDocente).eq('escuela', escuelaActual).eq('grupo', grupoAntiguo);
                if (docenteError) {
                    mostrarAlerta('El grupo de los alumnos se actualizó, pero no se pudo actualizar el perfil docente: ' + escaparHTML(docenteError.message), 'error');
                    await cargarEstructuraDocente(escuelaActual, grupoAntiguo);
                    return;
                }

                mostrarAlerta('¡El grupo ha sido renombrado exitosamente!', 'exito');
                await cargarEstructuraDocente(escuelaActual, nombreLimpio);
            });
        }

        function eliminarGrupoActual(escuelaObjetivo = null, grupoObjetivo = null) {
            cerrarMenuAdministracion();
            const grupoAEliminar = grupoObjetivo || document.getElementById('select-grupo-docente').value;
            const escuelaActual = escuelaObjetivo || document.getElementById('select-escuela-docente').value;

            if (grupoAEliminar === 'General') return mostrarAlerta("El grupo 'General' no se puede eliminar.", 'error');
            if (!grupoAEliminar || !escuelaActual || !escuelasYGrupos[escuelaActual]) return mostrarAlerta('Selecciona un grupo válido para eliminar.', 'error');

            mostrarConfirmacion(`¿Seguro que deseas eliminar el grupo <b>"${escaparHTML(grupoAEliminar)}"</b>?<br><br>También se eliminarán permanentemente las cuentas de todos los alumnos de este grupo. Esta acción no se puede deshacer.`, async function() {
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;
                const { error: alumnosError } = await _supabase.from('usuarios').delete().eq('id_docente', idDocente).eq('escuela', escuelaActual).eq('grupo', grupoAEliminar).eq('rol', 'alumno');
                if (alumnosError) return mostrarAlerta('Error al eliminar el grupo: ' + escaparHTML(alumnosError.message), 'error');
                const { error: docenteError } = await _supabase.from('usuarios').update({ grupo: 'General' }).eq('id_usuario', idDocente).eq('escuela', escuelaActual).eq('grupo', grupoAEliminar);
                if (docenteError) {
                    mostrarAlerta('Las cuentas de los alumnos se eliminaron, pero no se pudo actualizar el grupo del perfil docente: ' + escaparHTML(docenteError.message), 'error');
                    await cargarEstructuraDocente(escuelaActual, grupoAEliminar);
                    return;
                }

                mostrarAlerta('El grupo y las cuentas de sus alumnos se eliminaron correctamente.', 'exito');
                const grupoDestino = [...escuelasYGrupos[escuelaActual]].find(grupo => grupo !== 'General') || null;
                await cargarEstructuraDocente(escuelaActual, grupoDestino);
            });
        }

        function editarEscuelaActual(escuelaObjetivo = null) {
            cerrarMenuAdministracion();
            const escuelaActual = escuelaObjetivo || document.getElementById('select-escuela-docente').value;
            if (!escuelaActual) return mostrarAlerta('Selecciona una escuela primero.', 'error');

            abrirModalCustom("Actualizar escuela", `Nuevo nombre para "${escuelaActual}"`, async function(nuevoNombre) {
                if (!textoLimpio(nuevoNombre) || textoLimpio(nuevoNombre) === escuelaActual) return;
                const nombreLimpio = nombreValido(nuevoNombre, 'escuela');
                if (!nombreLimpio) return;
                if (escuelasYGrupos[nombreLimpio]) return mostrarAlerta('Ya existe una escuela con ese nombre.', 'error');
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;

                const { error: alumnosError } = await _supabase.from('usuarios').update({ escuela: nombreLimpio }).eq('id_docente', idDocente).eq('escuela', escuelaActual).eq('rol', 'alumno');
                if (alumnosError) return mostrarAlerta('Error al actualizar la escuela: ' + escaparHTML(alumnosError.message), 'error');
                const { error: docenteError } = await _supabase.from('usuarios').update({ escuela: nombreLimpio }).eq('id_usuario', idDocente).eq('escuela', escuelaActual);
                if (docenteError) {
                    mostrarAlerta('Los alumnos se actualizaron, pero no se pudo actualizar el perfil docente: ' + escaparHTML(docenteError.message), 'error');
                    await cargarEstructuraDocente(escuelaActual);
                    return;
                }

                mostrarAlerta('¡La escuela se actualizó correctamente!', 'exito');
                await cargarEstructuraDocente(nombreLimpio);
            });
        }

        function eliminarEscuelaActual(escuelaObjetivo = null) {
            cerrarMenuAdministracion();
            const escuelaAEliminar = escuelaObjetivo || document.getElementById('select-escuela-docente').value;
            if (!escuelaAEliminar) return mostrarAlerta('Selecciona una escuela primero.', 'error');

            const otrasEscuelas = Object.keys(escuelasYGrupos).filter(escuela => escuela !== escuelaAEliminar);
            const escuelaDestino = otrasEscuelas.includes('Principal')
                ? 'Principal'
                : (otrasEscuelas[0] || 'Escuela No Asignada');
            const gruposDestino = escuelasYGrupos[escuelaDestino];
            const grupoDestino = gruposDestino
                ? [...gruposDestino].find(grupo => grupo !== 'General') || 'Grupo No Asignado'
                : 'Grupo No Asignado';

            mostrarConfirmacion(`¿Seguro que deseas eliminar la escuela <b>"${escaparHTML(escuelaAEliminar)}"</b>, todos sus grupos y las cuentas de sus alumnos?<br><br>Esta acción es permanente y no se puede deshacer.`, async function() {
                const idDocente = await exigirSesionDocente();
                if (!idDocente) return;
                const { error: alumnosError } = await _supabase.from('usuarios').delete().eq('id_docente', idDocente).eq('escuela', escuelaAEliminar).eq('rol', 'alumno');
                if (alumnosError) return mostrarAlerta('Error al eliminar las cuentas de los alumnos: ' + escaparHTML(alumnosError.message), 'error');
                const { error: docenteError } = await _supabase.from('usuarios').update({ escuela: escuelaDestino, grupo: grupoDestino }).eq('id_usuario', idDocente).eq('escuela', escuelaAEliminar);
                if (docenteError) {
                    mostrarAlerta('Las cuentas de los alumnos se eliminaron, pero no se pudo actualizar el perfil docente: ' + escaparHTML(docenteError.message), 'error');
                    await cargarEstructuraDocente(escuelaAEliminar);
                    return;
                }

                mostrarAlerta('La escuela, sus grupos y las cuentas de sus alumnos se eliminaron correctamente.', 'exito');
                await cargarEstructuraDocente(escuelaDestino, grupoDestino);
            });
        }

        function agregarAlumnoPrompt() {
            const idDocente = sessionStorage.getItem('id_docente');
            if (!idDocente) return cerrarSesion();
            const selEscuela = document.getElementById('select-escuela-docente').value;
            const selGrupo = document.getElementById('select-grupo-docente').value;
            if (!selEscuela || !selGrupo) return mostrarAlerta('Selecciona una escuela y un grupo primero.', 'error');

            abrirModalCustom("Agregar Nuevo Alumno", "Nombre completo del alumno", async function(nombreAlumno) {
                if (!textoLimpio(nombreAlumno)) return;
                const nombreLimpio = nombreValido(nombreAlumno, 'alumno');
                if (!nombreLimpio) return;

                document.getElementById('modal-registro-voz').classList.remove('oculta');
                document.getElementById('nombre-alumno-voz').innerText = nombreLimpio;
                document.getElementById('registro-grado-alumno').innerHTML = opcionesGrado(gradoDesdeGrupo(selGrupo) || 1);
                document.getElementById('btn-cancelar-registro-voz').disabled = false;
                const btnGrabar = document.getElementById('btn-grabar-voz');
                const estadoVoz = document.getElementById('registro-voz-estado');
                const btnCancelarVoz = document.getElementById('btn-cancelar-registro-voz');
                estadoVoz.innerText = '';

                btnGrabar.onclick = async function() {
                    btnGrabar.innerText = "🎤 Escuchando...";
                    btnGrabar.disabled = true;
                    btnCancelarVoz.disabled = true;
                    estadoVoz.innerText = 'Abriendo el micrófono…';
                    const capturaIniciada = await iniciarCapturaFrecuencia();
                    if (!capturaIniciada) {
                        btnGrabar.innerText = "Grabar (3 seg)";
                        btnGrabar.disabled = false;
                        btnCancelarVoz.disabled = false;
                        estadoVoz.innerText = 'No se pudo acceder al micrófono. Revisa el permiso e inténtalo de nuevo.';
                        return;
                    }

                    estadoVoz.innerText = 'Habla durante los 3 segundos para registrar su voz.';
                    setTimeout(async () => {
                        const frecuenciaObtenida = detenerCapturaFrecuencia();
                        btnGrabar.innerText = "Grabar (3 seg)";
                        btnGrabar.disabled = false;
                        btnCancelarVoz.disabled = false;

                        if (!vozDetectada(frecuenciaObtenida, muestrasFrecuenciaCapturadas)) {
                            estadoVoz.innerText = 'No detectamos una voz clara. Pide al alumno que hable cerca del micrófono e inténtalo otra vez.';
                            return;
                        }

                        // Solo se guarda el tono promedio (un número); el audio no se graba ni se sube.
                        if (!await exigirSesionDocente()) {
                            document.getElementById('modal-registro-voz').classList.add('oculta');
                            return;
                        }
                        const frecuencia = Number.isFinite(Number(frecuenciaObtenida)) ? Math.max(0, Math.min(2000, Number(frecuenciaObtenida))) : 0;
                        if (frecuencia <= 0) {
                            estadoVoz.innerText = 'No detectamos una voz clara. Inténtalo otra vez.';
                            return;
                        }
                        // La base crea al alumno y le asigna un código secreto único (FLU- + 5 caracteres)
                        const datosAlumno = {
                            p_nombre: nombreLimpio,
                            p_escuela: valorParaBase(selEscuela, ESCUELA_SIN_NOMBRE),
                            p_grupo: valorParaBase(selGrupo, GRUPO_SIN_NOMBRE),
                            p_frecuencia: frecuencia
                        };
                        const grado = gradoValido(document.getElementById('registro-grado-alumno').value);
                        btnCancelarVoz.disabled = true;
                        document.getElementById('modal-registro-voz').classList.add('oculta');
                        try {
                            let { data: codigo, error } = await _supabase.rpc('docente_crear_alumno', { ...datosAlumno, p_grado: grado });
                            // Si aún no se corrió supabase/grados-y-lecturas.sql, se crea sin grado
                            if (error && /p_grado|function/i.test(error.message || '')) ({ data: codigo, error } = await _supabase.rpc('docente_crear_alumno', datosAlumno));

                            if (error || !codigo) mostrarAlerta('No se pudo agregar al alumno. ' + escaparHTML(error?.message || ''), 'error');
                            else {
                                mostrarAlerta(`<b>¡${escaparHTML(nombreLimpio)} ya está en tu grupo!</b><br><br>Su código secreto para entrar es:<br><br><span style="font-size:1.8rem; letter-spacing:3px; background:#f1f5f9; padding:5px 15px; border-radius:8px;">${escaparHTML(codigo)}</span><br><br>Compártelo solo con el alumno y su familia.`, 'exito');
                                await cargarEstructuraDocente(selEscuela, selGrupo);
                            }
                        } catch (error) {
                            console.error('[Registro alumno] No se pudo crear el alumno:', error);
                            mostrarAlerta('No se pudo agregar al alumno. Revisa tu conexión e inténtalo de nuevo.', 'error');
                        }
                    }, 3000);
                };
            });
        }

        function eliminarAlumno(idUsuario) {
            mostrarConfirmacion("¿Eliminar a este alumno? Se borrará todo su progreso.", async function() {
                const selEscuela = document.getElementById('select-escuela-docente').value;
                const selGrupo = document.getElementById('select-grupo-docente').value;
                if (!await exigirSesionDocente()) return;
                const { error } = await _supabase.from('usuarios').delete().eq('id_usuario', idUsuario).eq('rol', 'alumno');

                if (error) mostrarAlerta('No se pudo eliminar: ' + escaparHTML(error.message), 'error');
                else await cargarEstructuraDocente(selEscuela, selGrupo);
            });
        }
