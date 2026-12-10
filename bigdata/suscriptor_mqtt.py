"""Suscriptor MQTT de Fluidamente → Data Lake (capa RAW) e InfluxDB (opcional).

Recibe del broker cada evento que publica la página web y lo guarda TAL CUAL llega
(sin limpiar) en archivos JSON Lines particionados por fecha:

    datalake/raw/fecha=AAAA-MM-DD/<tipo>.jsonl

Cada línea es un "sobre" con la hora de recepción, el tópico y el texto exacto del
mensaje. Así la capa RAW conserva los datos originales aunque vengan mal formados.

Uso:
    .venv\\Scripts\\python suscriptor_mqtt.py
"""
import json
import socket
import re
import ssl
import sys
from datetime import datetime, timezone

import configuracion as cfg

_influx = None


def ruta_raw(topico: str, recibido: datetime):
    tipo = re.sub(r"[^a-z0-9_]", "_", topico.rsplit("/", 1)[-1].lower()) or "desconocido"
    carpeta = cfg.RAW / f"fecha={recibido:%Y-%m-%d}"
    carpeta.mkdir(parents=True, exist_ok=True)
    return carpeta / f"{tipo}.jsonl"


def guardar_raw(topico: str, payload: bytes, qos: int = 0, recibido: datetime | None = None) -> dict:
    """Escribe un mensaje en la capa RAW sin modificar su contenido."""
    recibido = recibido or datetime.now(timezone.utc)
    sobre = {
        "recibido_utc": recibido.isoformat(timespec="milliseconds"),
        "topico": topico,
        "qos": qos,
        "payload": payload.decode("utf-8", errors="replace"),
    }
    with open(ruta_raw(topico, recibido), "a", encoding="utf-8") as archivo:
        archivo.write(json.dumps(sobre, ensure_ascii=False) + "\n")
    return sobre


def iniciar_influx():
    """Devuelve un escritor de InfluxDB si hay credenciales en .env; si no, None."""
    if not all([cfg.INFLUX_URL, cfg.INFLUX_TOKEN, cfg.INFLUX_ORG, cfg.INFLUX_BUCKET]):
        print("[Influx] Sin credenciales en .env: solo se usará el Data Lake.")
        return None
    try:
        from influxdb_client import InfluxDBClient
        from influxdb_client.client.write_api import SYNCHRONOUS
    except ImportError:
        print("[Influx] Falta instalar influxdb-client: pip install influxdb-client")
        return None
    cliente = InfluxDBClient(url=cfg.INFLUX_URL, token=cfg.INFLUX_TOKEN, org=cfg.INFLUX_ORG)
    print(f"[Influx] Escribiendo en el bucket '{cfg.INFLUX_BUCKET}'.")
    return cliente.write_api(write_options=SYNCHRONOUS)


def guardar_influx(payload: bytes) -> None:
    """Manda a InfluxDB las métricas numéricas de cada lectura (serie de tiempo)."""
    if _influx is None:
        return
    try:
        from influxdb_client import Point

        evento = json.loads(payload)
        if evento.get("tipo") != "lectura":
            return
        punto = (
            Point("lectura")
            .tag("nivel", str(evento.get("nivel")))
            .tag("modo", str(evento.get("modo")))
            .tag("id_alumno", str(evento.get("id_alumno")))
            .field("ppm", float(evento.get("ppm") or 0))
            .field("precision", float(evento.get("precision") or 0))
            .field("segundos", float(evento.get("segundos") or 0))
            .field("aprobada", bool(evento.get("aprobada")))
            .time(evento.get("ts_cliente"))
        )
        _influx.write(bucket=cfg.INFLUX_BUCKET, record=punto)
    except Exception as error:  # Influx nunca debe detener la captura en RAW
        print(f"[Influx] No se escribió el punto: {error}")


def al_conectar(cliente, _userdata, _flags, codigo, _props=None):
    if codigo == 0:
        cliente.subscribe(cfg.MQTT_TOPICO, qos=1)
        print(f"[MQTT] Conectado. Escuchando '{cfg.MQTT_TOPICO}'...")
    else:
        print(f"[MQTT] Conexión rechazada: {codigo} (revisa usuario y contraseña en .env)")


def al_suscribir(_cliente, _userdata, _mid, codigos, _props=None):
    if any(codigo.is_failure for codigo in codigos):
        print(f"[MQTT] El broker NEGÓ la suscripción ({codigos}). Revisa Authorization en EMQX.")
    else:
        print("[MQTT] Suscripción aceptada. Esperando mensajes...")


def al_recibir(_cliente, _userdata, mensaje):
    sobre = guardar_raw(mensaje.topic, mensaje.payload, mensaje.qos)
    guardar_influx(mensaje.payload)
    print(f"[RAW] {sobre['recibido_utc']}  {mensaje.topic}  ({len(mensaje.payload)} bytes)")


def main():
    global _influx
    if not cfg.MQTT_HOST:
        sys.exit("Falta MQTT_HOST en bigdata/.env (copia .env.ejemplo y llénalo).")

    import paho.mqtt.client as mqtt

    _influx = iniciar_influx()
    cliente = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"fluidamente-suscriptor-{socket.gethostname()}")
    cliente.username_pw_set(cfg.MQTT_USUARIO, cfg.MQTT_CONTRASENA)
    cliente.tls_set(ca_certs=cfg.MQTT_CA, tls_version=ssl.PROTOCOL_TLS_CLIENT)
    cliente.on_connect = al_conectar
    cliente.on_message = al_recibir
    cliente.on_subscribe = al_suscribir
    cliente.connect(cfg.MQTT_HOST, cfg.MQTT_PUERTO, keepalive=60)
    print(f"[Data Lake] Guardando en {cfg.RAW}")
    try:
        cliente.loop_forever()
    except KeyboardInterrupt:
        print("\nSuscriptor detenido.")


if __name__ == "__main__":
    main()
