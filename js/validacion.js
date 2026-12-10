function textoLimpio(valor) {
    return String(valor ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
}

function validarNombrePersona(valor, etiqueta = 'El nombre') {
    const texto = textoLimpio(valor);
    if (!texto) return `${etiqueta} es obligatorio.`;
    if (texto.length < 2 || texto.length > 80) return `${etiqueta} debe tener entre 2 y 80 caracteres.`;
    if (!/^\p{L}[\p{L}\p{M} .'’-]*$/u.test(texto)) return `${etiqueta} solo puede llevar letras, espacios, puntos o guiones.`;
    return '';
}

function validarNombreEscuelaGrupo(valor, etiqueta) {
    const texto = textoLimpio(valor);
    if (!texto) return `${etiqueta} es obligatorio.`;
    if (texto.length > 60) return `${etiqueta} puede tener máximo 60 caracteres.`;
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,°º#()'’/-]*$/u.test(texto)) {
        return `${etiqueta} solo puede llevar letras, números, espacios y . , ° # ( ) / -`;
    }
    return '';
}

function validarCorreo(valor) {
    const correo = textoLimpio(valor).toLowerCase();
    if (!correo) return 'Escribe tu correo.';
    if (correo.length > 254 || !/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i.test(correo)) {
        return 'Ese correo no es válido.';
    }
    return '';
}

// Acepta "flu 7kq2m", "FLU7KQ2M" o "7KQ2M" y lo deja como "FLU-7KQ2M"
function normalizarCodigo(valor) {
    let codigo = String(valor ?? '').toUpperCase().replace(/[\s_–—]+/g, '').replace(/[^A-Z0-9-]/g, '');
    if (codigo.startsWith('FLU-')) return codigo;
    if (codigo.startsWith('FLU')) return 'FLU-' + codigo.slice(3).replace(/^-/, '');
    return 'FLU-' + codigo.replace(/^-/, '');
}

function validarCodigo(codigo) {
    return /^FLU-[A-Z0-9]{3,8}$/.test(codigo) ? '' : 'Revisa el código: se ve así, FLU-7KQ2M.';
}

const CONTRASENAS_DEBILES = [
    '12345678', '123456789', '1234567890', '12341234', '11111111', '00000000', '87654321',
    'password', 'contraseña', 'contrasena', 'qwerty', 'abc123', 'abcd1234', 'fluidamente',
    'maestro', 'maestra', 'escuela', 'mexico', 'iloveyou', 'admin'
];

function reglasContrasena(contrasena) {
    const p = String(contrasena || '');
    return [
        { ok: p.length >= 8, texto: '8 caracteres o más' },
        { ok: /[A-Z]/.test(p), texto: 'Una mayúscula' },
        { ok: /[a-z]/.test(p), texto: 'Una minúscula' },
        { ok: /\d/.test(p), texto: 'Un número' }
    ];
}

function validarContrasenaSegura(contrasena, correo = '') {
    const p = String(contrasena || '');
    if (!p) return 'Escribe una contraseña.';
    if (p !== p.trim()) return 'La contraseña no puede empezar ni terminar con espacios.';
    if (p.length > 72) return 'La contraseña puede tener máximo 72 caracteres.';
    const faltan = reglasContrasena(p).filter(regla => !regla.ok).map(regla => regla.texto.toLowerCase());
    if (faltan.length) return `A tu contraseña le falta: ${faltan.join(', ')}.`;
    const minusculas = p.toLowerCase();
    if (CONTRASENAS_DEBILES.some(debil => minusculas.includes(debil)) || /^(.)\1+$/.test(p.replace(/\d+$/, ''))) {
        return 'Esa contraseña es muy fácil de adivinar. Elige otra.';
    }
    const usuario = String(correo || '').split('@')[0].toLowerCase();
    if (usuario.length >= 4 && minusculas.includes(usuario)) return 'La contraseña no debe incluir tu correo.';
    return '';
}

function conectarMedidorContrasena(idCampo) {
    const campo = document.getElementById(idCampo);
    if (!campo || campo.dataset.medidor) return;
    campo.dataset.medidor = '1';
    const lista = document.createElement('ul');
    lista.className = 'reglas-contrasena';
    lista.setAttribute('aria-live', 'polite');
    const pintar = () => {
        lista.replaceChildren(...reglasContrasena(campo.value).map(regla => {
            const item = document.createElement('li');
            item.className = regla.ok ? 'cumple' : '';
            item.textContent = `${regla.ok ? '✓' : '•'} ${regla.texto}`;
            return item;
        }));
    };
    campo.addEventListener('input', pintar);
    (campo.closest('.campo-contrasena-login') || campo).insertAdjacentElement('afterend', lista);
    pintar();
}

function valorParaBase(valor, nombreVacio) {
    return valor === nombreVacio ? null : valor;
}

['reg-pass', 'input-nueva-pass-1'].forEach(conectarMedidorContrasena);
