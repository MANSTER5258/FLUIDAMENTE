// =====================================================================
// EXPERIENCIA: ajolote acompañante, avisos pequeños, hoja de resultado,
// tecla Enter en formularios y caminos que se redibujan al cambiar el tamaño.
// =====================================================================
(function () {
    const RUTAS_POSES = {
        saludo: 'assets/ajolotito.png',
        feliz: 'assets/ajolote/feliz.jpg',
        triste: 'assets/ajolote/triste.jpg',
        pensando: 'assets/ajolote/pensando.jpg',
        animo: 'assets/ajolote/animo.jpg',
        leyendo: 'assets/ajolote/leyendo.jpg'
    };
    const posesListas = {};
    let fondoRecortado = true;

    function quitarFondoBlanco(imagen) {
        const escala = Math.min(1, 480 / Math.max(imagen.naturalWidth, imagen.naturalHeight));
        const ancho = Math.max(1, Math.round(imagen.naturalWidth * escala));
        const alto = Math.max(1, Math.round(imagen.naturalHeight * escala));
        const lienzo = document.createElement('canvas');
        lienzo.width = ancho;
        lienzo.height = alto;
        const ctx = lienzo.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(imagen, 0, 0, ancho, alto);
        const datos = ctx.getImageData(0, 0, ancho, alto); // falla si la imagen viene de file://
        const p = datos.data;
        const claridad = i => 255 - Math.min(p[i], p[i + 1], p[i + 2]);
        const saturacion = i => Math.max(p[i], p[i + 1], p[i + 2]) - Math.min(p[i], p[i + 1], p[i + 2]);
        const esFondo = k => claridad(k * 4) <= 60 && saturacion(k * 4) <= 24;

        // 
        const visitado = new Uint8Array(ancho * alto);
        const pila = [];
        for (let x = 0; x < ancho; x++) pila.push(x, (alto - 1) * ancho + x);
        for (let y = 0; y < alto; y++) pila.push(y * ancho, y * ancho + ancho - 1);
        while (pila.length) {
            const k = pila.pop();
            if (visitado[k] || !esFondo(k)) continue;
            visitado[k] = 1;
            const x = k % ancho;
            if (x > 0) pila.push(k - 1);
            if (x < ancho - 1) pila.push(k + 1);
            if (k >= ancho) pila.push(k - ancho);
            if (k < ancho * (alto - 1)) pila.push(k + ancho);
        }
        for (let k = 0; k < ancho * alto; k++) {
            if (!visitado[k]) continue;
            const i = k * 4;
            const c = claridad(i);
            if (c <= 10) { p[i + 3] = 0; continue; }
            // Orillas suaves y sombra: se quedan semitransparentes
            const a = Math.min(1, (c - 10) / 50);
            p[i] = Math.max(0, Math.round(255 - (255 - p[i]) / a));
            p[i + 1] = Math.max(0, Math.round(255 - (255 - p[i + 1]) / a));
            p[i + 2] = Math.max(0, Math.round(255 - (255 - p[i + 2]) / a));
            p[i + 3] = Math.round(a * 255 * 0.9);
        }
        ctx.putImageData(datos, 0, 0);
        return { lienzo, escala };
    }

    const OJOS_POSE = {
        saludo: [[187, 169, 236, 209], [283, 149, 331, 190]],
        triste: [[235, 229, 309, 290], [380, 240, 451, 307]],
        pensando: [[246, 305, 317, 381], [378, 284, 441, 356]],
        animo: [[377, 151, 452, 214], [511, 126, 578, 200]],
        leyendo: [[185, 196, 251, 271], [312, 195, 386, 271]]
    };
    const cuadrosPose = {};   
    const urlAPose = new Map();   
    const precargadas = [];      

    function promedio(colores, respaldo) {
        if (!colores.length) return respaldo;
        const suma = colores.reduce((t, c) => [t[0] + c[0], t[1] + c[1], t[2] + c[2]], [0, 0, 0]);
        return suma.map(v => Math.round(v / colores.length));
    }

    function lienzoAUrl(lienzo) {
        return new Promise(resolve => lienzo.toBlob(blob => {
            const url = blob ? URL.createObjectURL(blob) : lienzo.toDataURL('image/png');
            const imagen = new Image();
            imagen.src = url;
            precargadas.push(imagen);
            resolve(url);
        }, 'image/png'));
    }

    // Separa cada ojo del resto de la cara siguiendo su forma real (no una elipse),
    function analizarOjos(o, W, H, cajas) {
        const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
        const color = k => [o[k * 4], o[k * 4 + 1], o[k * 4 + 2]];
        const blancos = [], oscuros = [], pieles = [];

        const ventanas = cajas.map(([x0, y0, x1, y1]) => {
            const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, rx = (x1 - x0) / 2, ry = (y1 - y0) / 2;
            const v = {
                cx, cy, rx, ry,
                vx0: Math.max(0, Math.floor(x0 - rx * 0.75)), vx1: Math.min(W - 1, Math.ceil(x1 + rx * 0.75)),
                vy0: Math.max(0, Math.floor(y0 - ry * 0.75)), vy1: Math.min(H - 1, Math.ceil(y1 + ry * 0.75))
            };
            v.dist = k => { const x = k % W, y = (k / W) | 0; return ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2; };
            for (let y = v.vy0; y <= v.vy1; y++) {
                for (let x = v.vx0; x <= v.vx1; x++) {
                    const k = y * W + x, i = k * 4, d = v.dist(k);
                    if (d <= 2.2 && o[i + 3] < 250) {
                        // En el PNG el blanco del ojo quedó transparente: se rellena de blanco
                        const a = o[i + 3] / 255;
                        for (let c = 0; c < 3; c++) o[i + c] = Math.round(o[i + c] * a + 255 * (1 - a));
                        o[i + 3] = 255;
                    }
                    const [r, g, b] = color(k);
                    if (d <= 1 && Math.min(r, g, b) > 236) blancos.push([r, g, b]);
                    if (d <= 1 && Math.max(r, g, b) < 95 && b > r) oscuros.push([r, g, b]);
                    if (d > 1.3 && d < 3 && r > 225 && g > 150 && r - b > 30 && r - b < 80) pieles.push([r, g, b]);
                }
            }
            return v;
        });

        const BLANCO = promedio(blancos, [252, 252, 252]);
        const PUPILA = promedio(oscuros, [32, 52, 96]);
        const PIEL = promedio(pieles, [247, 180, 195]);

        // Cuánto de "ojo" tiene un pixel: se ajusta como mezcla de piel, blanco y pupila
        // (así las orillas entre blanco y pupila también cuentan como ojo).
        const A = [BLANCO[0] - PIEL[0], BLANCO[1] - PIEL[1], BLANCO[2] - PIEL[2]];
        const B = [PUPILA[0] - PIEL[0], PUPILA[1] - PIEL[1], PUPILA[2] - PIEL[2]];
        const punto = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
        const aa = punto(A, A), bb = punto(B, B), ab = punto(A, B);
        const det = aa * bb - ab * ab || 1;
        const partes = k => {
            const p = color(k);
            const q = [p[0] - PIEL[0], p[1] - PIEL[1], p[2] - PIEL[2]];
            const qa = punto(q, A), qb = punto(q, B);
            let a = (qa * bb - qb * ab) / det;
            let b = (qb * aa - qa * ab) / det;
            if (a < 0) { a = 0; b = Math.max(0, qb / bb); }
            if (b < 0) { b = 0; a = Math.max(0, qa / aa); }
            return { e: Math.min(1, a + b), pupila: a + b > 0 ? b / (a + b) : 0 };
        };
        const ojoDe = k => partes(k).e;
        const ARMAZON = [62, 88, 148];
        const azulOscuro = k => { const [r, g, b] = color(k); return b - r > 22 && (r + g + b) / 3 < 185; };

        const ojos = [];
        for (const v of ventanas) {
            const dentro = k => { const x = k % W, y = (k / W) | 0; return x >= v.vx0 && x <= v.vx1 && y >= v.vy0 && y <= v.vy1; };
            
            const lentes = new Set();
            const pila = [];
            for (let x = v.vx0; x <= v.vx1; x++) pila.push(v.vy0 * W + x, v.vy1 * W + x);
            for (let y = v.vy0; y <= v.vy1; y++) pila.push(y * W + v.vx0, y * W + v.vx1);
            while (pila.length) {
                const k = pila.pop();
                if (lentes.has(k) || !dentro(k) || !azulOscuro(k)) continue;
                lentes.add(k);
                const x = k % W;
                if (x > v.vx0) pila.push(k - 1);
                if (x < v.vx1) pila.push(k + 1);
                pila.push(k - W, k + W);
            }
            const cercaLentes = new Set(lentes);
            for (let paso = 0; paso < 2; paso++) {
                const nuevos = [];
                cercaLentes.forEach(k => {
                    for (const n of [k - 1, k + 1, k - W, k + W]) if (!cercaLentes.has(n) && dentro(n)) nuevos.push(n);
                });
                nuevos.forEach(n => cercaLentes.add(n));
            }
            
            const e = new Map();
            for (let y = v.vy0; y <= v.vy1; y++) {
                for (let x = v.vx0; x <= v.vx1; x++) {
                    const k = y * W + x;
                    if (v.dist(k) <= 0.35 && !cercaLentes.has(k) && ojoDe(k) > 0.5) pila.push(k);
                }
            }
            while (pila.length) {
                const k = pila.pop();
                if (e.has(k) || !dentro(k) || cercaLentes.has(k) || v.dist(k) > 2.4) continue;
                const valor = ojoDe(k);
                if (valor <= 0.45) continue;
                e.set(k, valor);
                const x = k % W;
                if (x > v.vx0) pila.push(k - 1);
                if (x < v.vx1) pila.push(k + 1);
                pila.push(k - W, k + W);
            }
            
            for (let paso = 0; paso < 2; paso++) {
                const nuevos = [];
                e.forEach((_, k) => {
                    for (const n of [k - 1, k + 1, k - W, k + W, k - W - 1, k - W + 1, k + W - 1, k + W + 1]) {
                        if (e.has(n) || !dentro(n) || cercaLentes.has(n)) continue;
                        const valor = ojoDe(n);
                        if (valor > 0.03) nuevos.push([n, valor]);
                    }
                });
                nuevos.forEach(([n, valor]) => e.set(n, valor));
            }
            if (e.size < 20 || e.size > Math.PI * v.rx * v.ry * 3) return null; // algo salió mal: sin parpadeo

            
            const buena = k => dentro(k) && !e.has(k) && !cercaLentes.has(k) && ojoDe(k) < 0.15;
            const buscar = (k, paso) => {
                let n = k, pasos = 0;
                while (e.has(n) && pasos < 400) { n += paso; pasos++; }
                for (let extra = 0; extra < 5; extra++, n += paso, pasos++) {
                    if (buena(n)) return { c: color(n), d: pasos };
                    if (!dentro(n)) break;
                }
                return null;
            };
            const piel = new Map();
            let xmin = W, xmax = 0, ymin = H, ymax = 0;
            e.forEach((_, k) => {
                const x = k % W, y = (k / W) | 0;
                if (x < xmin) xmin = x;
                if (x > xmax) xmax = x;
                if (y < ymin) ymin = y;
                if (y > ymax) ymax = y;
                const estimaciones = [];
                for (const [p1, p2] of [[buscar(k, -1), buscar(k, 1)], [buscar(k, -W), buscar(k, W)]]) {
                    if (p1 && p2) estimaciones.push(mezcla(p1.c, p2.c, p1.d / (p1.d + p2.d)));
                    else if (p1 || p2) estimaciones.push((p1 || p2).c);
                }
                piel.set(k, estimaciones.length ? promedio(estimaciones, PIEL) : PIEL);
            });
            
            for (let vuelta = 0; vuelta < 60; vuelta++) {
                piel.forEach((c, k) => {
                    let r = 0, g = 0, b = 0, n = 0;
                    for (const m of [k - 1, k + 1, k - W, k + W]) {
                        const vecino = piel.get(m) || (buena(m) ? color(m) : null);
                        if (!vecino) continue;
                        r += vecino[0]; g += vecino[1]; b += vecino[2]; n++;
                    }
                    if (n) piel.set(k, [r / n, g / n, b / n]);
                });
            }
            const borde = new Map();
            e.forEach((_, k) => {
                for (const n of [k - 1, k + 1, k - W, k + W, k - 2, k + 2, k - 2 * W, k + 2 * W]) {
                    if (borde.has(n) || !cercaLentes.has(n) || lentes.has(n)) continue;
                    const p = color(n);
                    const d = [BLANCO[0] - ARMAZON[0], BLANCO[1] - ARMAZON[1], BLANCO[2] - ARMAZON[2]];
                    const t = Math.max(0, Math.min(1, ((p[0] - ARMAZON[0]) * d[0] + (p[1] - ARMAZON[1]) * d[1] + (p[2] - ARMAZON[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1)));
                    // Solo si el pixel es mezcla de armazón con BLANCO (no con piel)
                    const errorBlanco = [0, 1, 2].reduce((suma, c) => suma + (p[c] - (ARMAZON[c] + d[c] * t)) ** 2, 0);
                    const dp = [PIEL[0] - ARMAZON[0], PIEL[1] - ARMAZON[1], PIEL[2] - ARMAZON[2]];
                    const tp = Math.max(0, Math.min(1, ((p[0] - ARMAZON[0]) * dp[0] + (p[1] - ARMAZON[1]) * dp[1] + (p[2] - ARMAZON[2]) * dp[2]) / (dp[0] * dp[0] + dp[1] * dp[1] + dp[2] * dp[2] || 1)));
                    const errorPiel = [0, 1, 2].reduce((suma, c) => suma + (p[c] - (ARMAZON[c] + dp[c] * tp)) ** 2, 0);
                    if (t > 0.05 && errorBlanco < errorPiel) borde.set(n, t);
                }
            });
            const pupila = new Map();
            e.forEach((_, k) => pupila.set(k, Math.max(0, Math.min(1, partes(k).pupila))));
            ojos.push({ e, piel, borde, pupila, xmin, xmax, ymin, ymax, cx: (xmin + xmax + 1) / 2, cy: (ymin + ymax + 1) / 2, hw: (xmax - xmin + 1) / 2, hh: (ymax - ymin + 1) / 2 });
        }
        return { ojos, BLANCO, PUPILA, PIEL };
    }

    async function generarCuadros(pose, lienzo, escala) {
        const W = lienzo.width;
        const H = lienzo.height;
        const ctxBase = lienzo.getContext('2d', { willReadFrequently: true });
        const original = ctxBase.getImageData(0, 0, W, H);
        const o = original.data;
        let analisis = null;
        if (OJOS_POSE[pose]) {
            try { analisis = analizarOjos(o, W, H, OJOS_POSE[pose].map(caja => caja.map(v => v * escala))); }
            catch (error) { analisis = null; }
            // Se guarda la base aunque falle el análisis: los ojos transparentes ya quedaron blancos
            ctxBase.putImageData(original, 0, 0);
        }
        const base = await lienzoAUrl(lienzo);
        const cuadros = { base };
        cuadrosPose[pose] = cuadros;
        urlAPose.set(base, pose);
        if (!analisis) return base;

        const { ojos, BLANCO, PUPILA, PIEL: PIEL_OJOS } = analisis;
        let sumaLado = 0;
        ojos.forEach(ojo => {
            let px = 0, peso = 0;
            ojo.pupila.forEach((t, k) => { const w = t * ojo.e.get(k); px += (k % W) * w; peso += w; });
            if (peso) sumaLado += Math.sign(px / peso - ojo.cx);
        });
        const lado = sumaLado >= 0 ? 1 : -1;
        const temporal = document.createElement('canvas');
        temporal.width = W;
        temporal.height = H;
        const tctx = temporal.getContext('2d');
        const poner = (datos, k, c) => {
            const i = k * 4;
            datos[i] = c[0]; datos[i + 1] = c[1]; datos[i + 2] = c[2]; datos[i + 3] = 255;
        };
        const sobre = (datos, k, c, alfa) => {
            const i = k * 4;
            for (let n = 0; n < 3; n++) datos[i + n] = Math.round(datos[i + n] + (c[n] - datos[i + n]) * alfa);
        };

        // Mueve la pupila dentro del ojo; la forma del ojo y su orilla no cambian.
        // Lo que la pupila deja libre se vuelve blanco con orilla suave.
        const mirar = (fx, fy) => {
            const datos = new Uint8ClampedArray(o);
            ojos.forEach(ojo => {
                const dx = Math.round(fx * ojo.hw * 2), dy = Math.round(fy * ojo.hh * 2);
                const colorOjo = k => {
                    const valor = ojo.e.get(k) || 0;
                    if (valor <= 0) return BLANCO;
                    let c;
                    if (valor >= 0.95) c = [o[k * 4], o[k * 4 + 1], o[k * 4 + 2]];
                    else {
                        const bruto = Math.max(0, Math.min(1, (ojo.pupila.get(k) - 0.35) / 0.4));
                        const t = bruto * bruto * (3 - 2 * bruto);
                        c = [0, 1, 2].map(n => BLANCO[n] + (PUPILA[n] - BLANCO[n]) * t);
                    }
                    return [0, 1, 2].map(n => BLANCO[n] + (c[n] - BLANCO[n]) * Math.min(1, valor * 1.15));
                };
                ojo.e.forEach((valor, k) => {
                    const xo = (k % W) - dx, yo = ((k / W) | 0) - dy;
                    const c = xo >= 0 && xo < W && yo >= 0 && yo < H ? colorOjo(yo * W + xo) : BLANCO;
                    const fondo = ojo.piel.get(k);
                    poner(datos, k, [0, 1, 2].map(n => fondo[n] + (c[n] - fondo[n]) * valor));
                });
            });
            return datos;
        };

        // Línea de pestañas con orilla suave, solo dentro de la forma del ojo.
        const pestana = (datos, ojo, curva, grosor, recorte) => {
            ojo.e.forEach((valor, k) => {
                const x = k % W, y = (k / W) | 0;
                const u = (x + 0.5 - ojo.cx) / ojo.hw;
                if (Math.abs(u) > recorte) return;
                const { y: yc, pendiente } = curva(u);
                const distancia = Math.abs(y + 0.5 - yc) / Math.sqrt(1 + pendiente * pendiente);
                const g = grosor * (1 - 0.45 * Math.min(1, u * u));
                const alfa = Math.max(0, Math.min(1, g / 2 + 0.5 - distancia)) * Math.min(1, valor * 3);
                if (alfa > 0) sobre(datos, k, PUPILA, alfa);
            });
        };

        // Párpado: baja hasta "fraccion" (0.5 = medio, 1 = cerrado) con la orilla curva.
        const parpadear = fraccion => {
            const datos = new Uint8ClampedArray(o);
            ojos.forEach(ojo => {
                const grosor = Math.max(1.6, ojo.hh * 0.18);
                const curva = fraccion >= 1
                    ? u => ({ y: ojo.cy + ojo.hh * (0.05 + 0.32 * (1 - u * u)), pendiente: (-0.64 * ojo.hh * u) / ojo.hw })
                    : u => ({ y: ojo.ymin + ojo.hh * 2 * fraccion + ojo.hh * 0.22 * (1 - u * u), pendiente: (-0.44 * ojo.hh * u) / ojo.hw });
                ojo.e.forEach((valor, k) => {
                    const y = (k / W) | 0;
                    const u = ((k % W) + 0.5 - ojo.cx) / ojo.hw;
                    if (fraccion >= 1 || y + 0.5 < curva(u).y) poner(datos, k, ojo.piel.get(k));
                });
                ojo.borde.forEach((blanco, k) => {
                    const y = (k / W) | 0;
                    const u = ((k % W) + 0.5 - ojo.cx) / ojo.hw;
                    if (fraccion < 1 && y + 0.5 >= curva(u).y) return;
                    const i = k * 4;
                    for (let n = 0; n < 3; n++) datos[i + n] = Math.max(0, Math.min(255, Math.round(o[i + n] + blanco * (PIEL_OJOS[n] - BLANCO[n]))));
                });
                pestana(datos, ojo, curva, grosor, fraccion >= 1 ? 0.78 : 1.2);
            });
            return datos;
        };

        const fabricas = {
            medio: () => parpadear(0.5),
            cerrado: () => parpadear(1),
            izq: () => mirar(lado < 0 ? -0.12 : -0.05, 0),
            der: () => mirar(lado > 0 ? 0.12 : 0.05, 0),
            arriba: () => mirar(0.03 * lado, -0.06)
        };
        for (const [nombre, fabrica] of Object.entries(fabricas)) {
            tctx.putImageData(new ImageData(fabrica(), W, H), 0, 0);
            const url = await lienzoAUrl(temporal);
            cuadros[nombre] = url;
            urlAPose.set(url, pose);
        }
        return base;
    }

    function prepararPose(nombre) {
        const ruta = RUTAS_POSES[nombre];
        urlAPose.set(ruta, nombre);
        return new Promise(resolve => {
            const imagen = new Image();
            imagen.onload = async () => {
                try {
                    const { lienzo, escala } = quitarFondoBlanco(imagen);
                    posesListas[nombre] = await generarCuadros(nombre, lienzo, escala);
                } catch (e) {
                    // Con file:// el navegador no deja leer la imagen: se usa tal cual, sin parpadeo
                    if (!posesListas[nombre] && !ruta.endsWith('.png')) {
                        fondoRecortado = false;
                        document.body.classList.add('ajolote-sin-recorte');
                    }
                }
                resolve();
            };
            imagen.onerror = () => resolve();
            imagen.src = ruta;
        });
    }

    function urlPose(nombre) {
        return posesListas[nombre] || RUTAS_POSES[nombre] || RUTAS_POSES.saludo;
    }

    // Cada imagen del ajolote parpadea y mueve los ojos por su cuenta, con tiempos al azar.
    const SELECTOR_AJOLOTES = '#companero-img, .companero-espejo, #hoja-mascota, .alerta-mascota, .ajolote-vivo, .palabras-ajolote-isla, .palabras-ajolote-camino';
    const estadosOjos = new WeakMap();
    const azar = (min, max) => min + Math.random() * (max - min);

    function planearOjos(pose) {
        const parpadeo = pose === 'triste'
            ? [['medio', 90], ['cerrado', 200], ['medio', 90]]
            : [['medio', 55], ['cerrado', 85], ['medio', 55]];
        const espera = ['base', azar(1800, 4600)];
        if (pose === 'leyendo') {
            // Recorre la línea del libro con la mirada, de izquierda a derecha
            return [['izq', azar(650, 900)], ['base', azar(500, 700)], ['der', azar(650, 900)], ...parpadeo, espera];
        }
        const r = Math.random();
        if (r < 0.5) return [...parpadeo, espera];
        if (r < 0.65) return [...parpadeo, ['base', 140], ...parpadeo, espera];
        const lado = pose === 'pensando' ? elegir(['arriba', 'izq', 'arriba']) : elegir(['izq', 'der', 'arriba']);
        return [[lado, azar(900, 1600)], ...parpadeo, espera];
    }

    function moverOjos() {
        const ahora = performance.now();
        document.querySelectorAll(SELECTOR_AJOLOTES).forEach(img => {
            const pose = urlAPose.get(img.getAttribute('src'));
            const cuadros = pose && cuadrosPose[pose];
            if (!cuadros || !cuadros.cerrado) return;
            if (!img.getClientRects().length) return; // oculta: no gasta trabajo
            let estado = estadosOjos.get(img);
            if (!estado) {
                estado = { cola: [], proximo: ahora + azar(600, 2600) };
                estadosOjos.set(img, estado);
            }
            if (ahora < estado.proximo) return;
            if (!estado.cola.length) estado.cola = planearOjos(pose);
            const [cuadro, duracion] = estado.cola.shift();
            const url = cuadros[cuadro] || cuadros.base;
            if (img.getAttribute('src') !== url) img.src = url;
            estado.proximo = ahora + duracion;
        });
    }

    // Las imágenes fijas (inicio, saludo, familia, mapas) usan el ajolote recortado para poder parpadear.
    function actualizarImagenesFijas() {
        document.querySelectorAll(SELECTOR_AJOLOTES).forEach(img => {
            const pose = urlAPose.get(img.getAttribute('src'));
            if (pose && RUTAS_POSES[pose] === img.getAttribute('src') && posesListas[pose]) img.src = posesListas[pose];
        });
    }

    // ---------- Ajolote acompañante ----------
   
    const POSE_BASE = {
        'pantalla-niveles-lectura': 'animo',
        'pantalla-refuerzo': 'animo',
        'pantalla-lectura': 'leyendo',
        'pantalla-clinica': 'leyendo'
    };
    const FRASES_PANTALLA = {
        'pantalla-niveles-lectura': ['¡Toca el nivel que brilla para empezar, {nombre}!', '¿Leemos juntos? Elige tu nivel.'],
        'pantalla-refuerzo': ['¡Elige una isla y vamos a practicar!', '¡Cada palabra te hace más fuerte!'],
        'pantalla-lectura': ['Toca 🎤 y lee en voz alta.'],
        'pantalla-clinica': ['Estas palabras son difíciles… ¡pero tú puedes!']
    };
    const FRASES_TOQUE = [
        '¡Tú puedes! 💪', '¡Me encanta leer contigo!', 'Si una palabra es difícil, tócala para escucharla 🔊',
        'Leer un poquito cada día hace tu racha más grande 🔥', '¡Eres un gran lector!', '¿Sabías que los ajolotes también leemos? 📖'
    ];
    const POSES_TOQUE = ['feliz', 'animo', 'saludo'];

    let pantallaActual = 'pantalla-login';
    let poseActual = 'saludo';
    let temporizadorBurbuja = null;
    let temporizadorPose = null;

    function nombreCorto() {
        const nombre = (sessionStorage.getItem('nombre_alumno_activo') || '').trim();
        return nombre ? nombre.split(/\s+/)[0] : 'amigo';
    }

    function elegir(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

    function ponerPose(pose) {
        poseActual = RUTAS_POSES[pose] ? pose : 'saludo';
        const url = urlPose(poseActual);
        const imagenes = [document.getElementById('companero-img'), ...document.querySelectorAll('.companero-espejo')];
        imagenes.forEach(img => {
            if (!img) return;
            img.src = url;
            img.dataset.pose = poseActual;
            img.classList.remove('anim-saludo', 'anim-feliz', 'anim-triste', 'anim-pensando', 'anim-animo', 'anim-leyendo');
            void img.offsetWidth; // reinicia la animación
            img.classList.add(`anim-${poseActual}`);
        });
    }

    // Cambia la pose y muestra un globo de texto. duracion 0 = se queda hasta el siguiente mensaje.
    function decir(pose, texto, opciones = {}) {
        const { duracion = 4500, volverABase = true } = opciones;
        ponerPose(pose);
        const burbuja = document.getElementById('companero-burbuja');
        clearTimeout(temporizadorBurbuja);
        clearTimeout(temporizadorPose);
        if (burbuja) {
            if (texto) {
                burbuja.textContent = texto.replace('{nombre}', nombreCorto());
                burbuja.classList.remove('visible');
                void burbuja.offsetWidth;
                burbuja.classList.add('visible');
            } else {
                burbuja.classList.remove('visible');
            }
        }
        if (duracion > 0) {
            temporizadorBurbuja = setTimeout(() => burbuja && burbuja.classList.remove('visible'), duracion);
            if (volverABase && POSE_BASE[pantallaActual] && pose !== POSE_BASE[pantallaActual]) {
                temporizadorPose = setTimeout(() => ponerPose(POSE_BASE[pantallaActual]), Math.min(duracion, 3200));
            }
        }
    }

    function alCambiarPantalla(id) {
        pantallaActual = id;
        document.body.dataset.pantalla = id;
        window.scrollTo(0, 0);
        ocultarHoja();
        const companero = document.getElementById('companero');
        const visible = Boolean(POSE_BASE[id]);
        companero.classList.toggle('oculta', !visible);
        document.body.classList.toggle('con-companero', visible);
        if (visible) decir(POSE_BASE[id], elegir(FRASES_PANTALLA[id] || ['¡Vamos!']));
    }

    // ---------- Avisos pequeños ----------
    function mostrarAviso(mensaje, tipo = 'error', duracion = 4500) {
        const contenedor = document.getElementById('avisos-rapidos');
        if (!contenedor) return;
        const aviso = document.createElement('div');
        aviso.className = `aviso-rapido aviso-${tipo}`;
        aviso.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        const icono = document.createElement('span');
        icono.className = 'aviso-icono';
        icono.textContent = tipo === 'exito' ? '✓' : tipo === 'error' ? '!' : 'i';
        const texto = document.createElement('span');
        texto.className = 'aviso-texto';
        texto.innerHTML = String(mensaje).replace(/^\s*(❌|⚠️|✅|ℹ️)\s*/u, '');
        const cerrar = document.createElement('button');
        cerrar.type = 'button';
        cerrar.className = 'aviso-cerrar';
        cerrar.setAttribute('aria-label', 'Cerrar aviso');
        cerrar.textContent = '×';
        const quitar = () => {
            aviso.classList.add('saliendo');
            setTimeout(() => aviso.remove(), 220);
        };
        cerrar.addEventListener('click', quitar);
        aviso.append(icono, texto, cerrar);
        contenedor.appendChild(aviso);
        while (contenedor.children.length > 3) contenedor.firstElementChild.remove();
        setTimeout(quitar, duracion);
        if (tipo === 'error' && POSE_BASE[pantallaActual]) decir('pensando', '¡Ups! Revisa el aviso de arriba.', { duracion: 3000 });
    }

    // ---------- Hoja de resultado ----------
    function mostrarHoja({ tipo = 'exito', titulo = '', detalle = '', datos = [], botones = [], pose } = {}) {
        const hoja = document.getElementById('hoja-resultado');
        if (!hoja) return;
        const poseHoja = pose || (tipo === 'exito' ? 'feliz' : 'triste');
        hoja.classList.remove('hoja-exito', 'hoja-error', 'visible');
        hoja.classList.add(tipo === 'exito' ? 'hoja-exito' : 'hoja-error');
        const mascota = document.getElementById('hoja-mascota');
        mascota.src = urlPose(poseHoja);
        mascota.className = `hoja-mascota anim-${poseHoja}`;
        document.getElementById('hoja-titulo').textContent = titulo;
        const detalleNodo = document.getElementById('hoja-detalle');
        detalleNodo.textContent = detalle;
        detalleNodo.classList.toggle('oculta', !detalle);
        const datosNodo = document.getElementById('hoja-datos');
        datosNodo.replaceChildren(...datos.map(({ icono, texto }) => {
            const chip = document.createElement('span');
            chip.className = 'hoja-dato';
            chip.textContent = `${icono ? icono + ' ' : ''}${texto}`;
            return chip;
        }));
        const botonesNodo = document.getElementById('hoja-botones');
        botonesNodo.replaceChildren(...botones.map(({ texto, accion, secundario }) => {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.className = secundario ? 'btn-secundario hoja-boton' : 'btn-gigante hoja-boton';
            boton.textContent = texto;
            boton.addEventListener('click', () => {
                ocultarHoja();
                if (accion) accion();
            });
            return boton;
        }));
        hoja.classList.remove('oculta');
        document.body.classList.add('con-hoja');
        requestAnimationFrame(() => hoja.classList.add('visible'));
        const principal = botonesNodo.querySelector('.btn-gigante');
        if (principal) setTimeout(() => principal.focus({ preventScroll: true }), 250);
        if (tipo === 'exito') lanzarConfeti();
    }

    function ocultarHoja() {
        const hoja = document.getElementById('hoja-resultado');
        if (!hoja || hoja.classList.contains('oculta')) return;
        hoja.classList.remove('visible');
        document.body.classList.remove('con-hoja');
        hoja.classList.add('oculta');
    }

    // Confeti ligero hecho con CSS (sin librerías)
    function lanzarConfeti() {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const colores = ['#ff9b55', '#6157e8', '#13a77a', '#ffc800', '#13a6b8', '#e45568'];
        const capa = document.createElement('div');
        capa.className = 'confeti-capa';
        capa.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 28; i++) {
            const pieza = document.createElement('span');
            pieza.className = 'confeti-pieza';
            pieza.style.left = `${Math.random() * 100}%`;
            pieza.style.background = colores[i % colores.length];
            pieza.style.animationDelay = `${Math.random() * 0.25}s`;
            pieza.style.animationDuration = `${0.9 + Math.random() * 0.7}s`;
            pieza.style.setProperty('--giro', `${Math.random() * 720 - 360}deg`);
            capa.appendChild(pieza);
        }
        document.body.appendChild(capa);
        setTimeout(() => capa.remove(), 1900);
    }

    // ---------- Tecla Enter en formularios ----------
    const ACCIONES_ENTER = {
        'input-codigo-alumno': () => loginCodigo('alumno'),
        'input-codigo-padre': () => loginCodigo('padre'),
        'docente-correo': () => document.getElementById('docente-pass').focus(),
        'docente-pass': () => loginDocente(),
        'reg-pass': () => registrarDocente(),
        'input-recuperar-correo': () => enviarCorreoRecuperacion(),
        'input-nueva-pass-2': () => guardarNuevaContrasena(),
        'modal-input-texto': () => document.getElementById('modal-btn-confirmar').click()
    };
    document.addEventListener('keydown', evento => {
        if (evento.key !== 'Enter' || evento.isComposing) return;
        const accion = ACCIONES_ENTER[evento.target && evento.target.id];
        if (accion) { evento.preventDefault(); accion(); }
    });

    // ---------- Redibujar caminos al cambiar el tamaño de la ventana ----------
    let temporizadorTamano = null;
    window.addEventListener('resize', () => {
        clearTimeout(temporizadorTamano);
        temporizadorTamano = setTimeout(() => {
            const activa = document.querySelector('section.pantalla.activa');
            if (!activa) return;
            if (activa.id === 'pantalla-refuerzo') {
                const islas = document.querySelector('#selector-mundos-palabras:not(.oculta) .palabras-islas-grid');
                if (islas && typeof dibujarCaminoIslasPalabras === 'function') dibujarCaminoIslasPalabras(islas);
                if (typeof dibujarCaminoPalabras === 'function') {
                    document.querySelectorAll('#ruta-palabras:not(.oculta) .palabras-capitulo-abierto .palabras-capitulo-nodos').forEach(dibujarCaminoPalabras);
                }
            } else if (activa.id === 'pantalla-niveles-lectura') {
                const islas = document.querySelector('#selector-mundos-lectura:not(.oculta) .palabras-islas-grid');
                if (islas && typeof dibujarCaminoIslasLectura === 'function') dibujarCaminoIslasLectura(islas);
                const nodos = document.querySelector('#ruta-niveles-lectura:not(.oculta) .lectura-mundo-nodos');
                if (nodos && typeof dibujarCaminoLectura === 'function') dibujarCaminoLectura(nodos);
            }
        }, 180);
    });

    // ---------- Inicio ----------
    document.addEventListener('pantalla-cambiada', evento => alCambiarPantalla(evento.detail));
    document.getElementById('companero-boton')?.addEventListener('click', () => {
        decir(elegir(POSES_TOQUE), elegir(FRASES_TOQUE));
    });
    Promise.all(Object.keys(RUTAS_POSES).map(prepararPose)).then(() => {
        ponerPose(poseActual);
        document.querySelectorAll('.practica-completada-mascota').forEach(img => { img.src = urlPose('feliz'); });
        actualizarImagenesFijas();
        setInterval(moverOjos, 40);
    });
    document.addEventListener('pantalla-cambiada', () => setTimeout(actualizarImagenesFijas, 60));

    window.Companero = { decir, ponerPose, urlPose, mostrarHoja, ocultarHoja, lanzarConfeti, cuadros: cuadrosPose, get fondoRecortado() { return fondoRecortado; } };
    window.mostrarAviso = mostrarAviso;
})();
