# Fluidamente · Solución de Big Data

```
Página web (alumno lee en voz alta)
   │  js/telemetria-mqtt.js  → MQTT sobre WebSocket seguro (wss, QoS 1)
   ▼
Broker EMQX Cloud Serverless   tópicos: fluidamente/v1/lectura · fluidamente/v1/practica_palabra
   │  MQTT sobre TLS (8883)
   ▼
suscriptor_mqtt.py ──► datalake/raw/fecha=AAAA-MM-DD/*.jsonl   (RAW, sin limpiar)
                  └─► InfluxDB (opcional, si hay credenciales en .env)
   ▼
procesamiento_datalake.ipynb (Pandas)
   ├─► datalake/processed/*.parquet   (PROCESSED: limpio)
   └─► datalake/curated/*.parquet|csv (CURATED: agregados, validación y gráficas)
```

La página web **sigue guardando en Supabase** como antes. MQTT es un camino adicional,
así que si el suscriptor está apagado la app no se rompe. Los eventos esperan en el
`localStorage` del navegador y se reenvían cuando hay conexión con el broker.

## Datos que viajan por MQTT

| Tópico | Cuándo se publica | Campos principales (unidades) |
|---|---|---|
| `fluidamente/v1/lectura` | Al terminar cada frase del Módulo de Lectura | `ppm` (palabras/min), `segundos` (s), `precision` (%), `total_palabras`, `palabras_reconocidas`, `nivel`, `aprobada`, `palabras_fallidas` |
| `fluidamente/v1/practica_palabra` | En cada intento del Módulo de Refuerzo / Clínica | `palabra_objetivo`, `transcripcion` (lo que entendió la Web Speech API), `correcto`, `ms_respuesta` (ms) |

Todos los mensajes llevan además `id_evento` (UUID para quitar duplicados), `ts_cliente` (ISO 8601 UTC),
`zona_horaria`, `id_alumno` (UUID), `version_app` y `origen` (`web` o `simulador`).
**No se envían** nombres, códigos de acceso ni audio: solo métricas de texto, como indica el Project Charter.

## Puesta en marcha

### 1. Broker EMQX Cloud Serverless (gratis, Spend Limit $0)
- Consola: <https://cloud-intl.emqx.com> → proyecto **Fluidamente** → broker **fluidamente-broker**
- Dirección: `sb714921.aka.us-east-1.emqxsl.com` · MQTT/TLS **8883** · WebSocket/TLS **8084**
- **Access Control → Authentication**: usuarios `fluidamente-web` (página) y `fluidamente-datalake` (suscriptor).
- **Access Control → Authorization**: `fluidamente-web` solo *publish* y `fluidamente-datalake` solo *subscribe*
  en `fluidamente/v1/#`. La contraseña de la página queda visible en el navegador, pero con ella no se pueden leer datos.

### 2. Página web
En `js/telemetria-mqtt.js` pega la contraseña de `fluidamente-web` en `contrasena: ''` y sube los cambios a GitHub Pages.

### 3. Suscriptor (en tu computadora)
```powershell
cd bigdata
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.ejemplo .env      # y llena MQTT_HOST, MQTT_USUARIO, MQTT_CONTRASENA
.venv\Scripts\python suscriptor_mqtt.py
```
Déjalo corriendo mientras los alumnos leen. Cada mensaje aparece en consola y se agrega a `datalake/raw/`.

### 4. Procesamiento
```powershell
.venv\Scripts\python -m jupyter notebook procesamiento_datalake.ipynb
```
Ejecuta todo (*Run All*). Genera PROCESSED, CURATED, `curated/validacion.json` y `curated/resultados.png`.

### Probar sin alumnos
```powershell
.venv\Scripts\python simular_eventos.py --local    # escribe ~300 eventos de prueba directo en RAW
.venv\Scripts\python simular_eventos.py --broker   # o los publica por el broker (prueba MQTT completa)
```
Los eventos simulados traen `origen = "simulador"` y algunos errores a propósito: duplicados, PPM imposibles,
datos sin alumno y JSON roto. Así se puede demostrar la limpieza. En el cuaderno, `INCLUIR_SIMULADOS = False`
deja solo los datos reales.

### InfluxDB (opcional)
Instala `influxdb-client` y llena las variables `INFLUX_*` en `.env`. El suscriptor escribirá cada lectura como
el *measurement* `lectura` (campos `ppm`, `precision`, `segundos`, `aprobada`; etiquetas `nivel`, `modo`, `id_alumno`).
Sin esas variables, solo usa el Data Lake.

## Para otro integrante del equipo

- **No copiar** `bigdata/.venv/` (es de cada computadora) ni `bigdata/datalake/` (son datos de alumnos).
- `bigdata/.env` tiene contraseñas: pásalo **por mensaje privado**, nunca en un repositorio público.
  Solo lo necesita quien vaya a correr el suscriptor.
- Requiere **Python 3.11 o más nuevo** (pandas 3). Crear el entorno con los comandos de la sección 3.
- Las pruebas hechas con Live Server / localhost llegan marcadas como `origen = "web-local"`. En el cuaderno,
  `INCLUIR_PRUEBAS_LOCALES = False` las excluye del análisis.
- **Solo una persona** debe tener el suscriptor encendido. Si dos lo encienden, cada uno guarda su propia copia
  del Data Lake en su computadora y los datos quedan repartidos.
- `.vscode/settings.json` evita que Live Server recargue la página cuando el suscriptor escribe en el Data Lake.
