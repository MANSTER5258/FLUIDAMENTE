// ===== TELEMETRÍA MQTT (materia de Big Data) =====
// Publica un evento por cada lectura y por cada intento de práctica de palabra
// hacia un broker MQTT (EMQX Cloud Serverless por WebSocket seguro). De ahí lo recibe
// bigdata/suscriptor_mqtt.py y lo guarda en el Data Lake (capa RAW).
//
// Es un camino EXTRA: la app sigue guardando en Supabase como siempre.
// Si el broker no responde, los eventos esperan en localStorage y se
// reenvían al reconectar; nunca se detiene la lectura del alumno.
//
// IMPORTANTE: estas credenciales quedan visibles en el navegador.
// En EMQX Cloud (Access Control → Authorization) este usuario solo puede PUBLICAR.
const TELEMETRIA_CONFIG = {
    activa: true,
    url: 'wss://sb714921.aka.us-east-1.emqxsl.com:8084/mqtt',   // EMQX Cloud Serverless
    usuario: 'fluidamente-web',   // usuario de solo publicar
    contrasena: 'fluidamente-web1',               // ← pega aquí la contraseña de fluidamente-web
    prefijoTopico: 'fluidamente/v1',
    versionApp: 'web-2026-12-09',
    libreria: 'https://unpkg.com/mqtt@5/dist/mqtt.min.js'
};

window.Telemetria = (() => {
    const CLAVE_PENDIENTES = 'telemetria_pendientes';
    const MAX_PENDIENTES = 300;
    let cliente = null;
    let conectando = null;
    const enVuelo = new Set();
    let pendientes = leerPendientes();

    function leerPendientes() {
        try { return JSON.parse(localStorage.getItem(CLAVE_PENDIENTES)) || []; } catch { return []; }
    }

    function guardarPendientes() {
        pendientes = pendientes.slice(-MAX_PENDIENTES);
        try { localStorage.setItem(CLAVE_PENDIENTES, JSON.stringify(pendientes)); } catch { /* almacenamiento lleno */ }
    }

    function configurada() {
        return TELEMETRIA_CONFIG.activa && Boolean(TELEMETRIA_CONFIG.url);
    }

    function nuevoId() {
        if (window.crypto?.randomUUID) return crypto.randomUUID();
        return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
    }

    function cargarLibreria() {
        if (window.mqtt) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = TELEMETRIA_CONFIG.libreria;
            script.onload = resolve;
            script.onerror = () => reject(new Error('No se pudo cargar mqtt.js'));
            document.head.appendChild(script);
        });
    }

    function enviar(evento) {
        if (!cliente?.connected || enVuelo.has(evento.id_evento)) return;
        enVuelo.add(evento.id_evento);
        const topico = `${TELEMETRIA_CONFIG.prefijoTopico}/${evento.tipo}`;
        // QoS 1: el broker confirma la entrega (puede llegar duplicado; se limpia en PROCESSED)
        cliente.publish(topico, JSON.stringify(evento), { qos: 1 }, error => {
            enVuelo.delete(evento.id_evento);
            if (error) {
                console.warn('[Telemetría] No se publicó, se reintentará:', error.message);
                return;
            }
            pendientes = pendientes.filter(item => item.id_evento !== evento.id_evento);
            guardarPendientes();
        });
    }

    function vaciarPendientes() {
        pendientes.forEach(enviar);
    }

    function conectar() {
        if (cliente) return Promise.resolve(cliente);
        if (conectando) return conectando;
        conectando = cargarLibreria().then(() => {
            cliente = window.mqtt.connect(TELEMETRIA_CONFIG.url, {
                username: TELEMETRIA_CONFIG.usuario,
                password: TELEMETRIA_CONFIG.contrasena,
                clientId: `fluidamente-web-${nuevoId().slice(0, 8)}`,
                reconnectPeriod: 5000,
                connectTimeout: 10000
            });
            cliente.on('connect', vaciarPendientes);
            cliente.on('close', () => enVuelo.clear());
            cliente.on('error', error => console.warn('[Telemetría] Error del broker:', error.message));
            return cliente;
        }).catch(error => {
            conectando = null;
            console.warn('[Telemetría]', error.message);
        });
        return conectando;
    }

    // tipo: 'lectura' | 'practica_palabra'. Nunca lanza errores hacia la app.
    function publicar(tipo, datos = {}) {
        try {
            if (!configurada()) return;
            const evento = {
                id_evento: nuevoId(),
                tipo,
                ts_cliente: new Date().toISOString(),
                zona_horaria: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
                version_app: TELEMETRIA_CONFIG.versionApp,
                // Las pruebas desde Live Server/localhost se marcan aparte para poder filtrarlas
                origen: (location.protocol === 'file:' || /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])$/.test(location.hostname)) ? 'web-local' : 'web',
                ...datos
            };
            pendientes.push(evento);
            guardarPendientes();
            conectar().then(vaciarPendientes);
        } catch (error) {
            console.warn('[Telemetría] Evento descartado:', error);
        }
    }

    // Si quedaron eventos de una sesión anterior, se intenta mandarlos al abrir la app
    if (configurada() && pendientes.length) conectar();

    return { publicar };
})();
