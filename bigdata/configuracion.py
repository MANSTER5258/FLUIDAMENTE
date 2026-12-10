"""Configuración compartida de la solución de Big Data de Fluidamente.

Lee las credenciales del archivo bigdata/.env (no se sube a GitHub).
"""
import os
from pathlib import Path

CARPETA = Path(__file__).resolve().parent
DATALAKE = CARPETA / "datalake"
RAW = DATALAKE / "raw"
PROCESSED = DATALAKE / "processed"
CURATED = DATALAKE / "curated"


def cargar_env(ruta: Path = CARPETA / ".env") -> None:
    """Carga variables KEY=valor del archivo .env sin depender de librerías extra."""
    if not ruta.exists():
        return
    for linea in ruta.read_text(encoding="utf-8").splitlines():
        linea = linea.strip()
        if not linea or linea.startswith("#") or "=" not in linea:
            continue
        clave, valor = linea.split("=", 1)
        os.environ.setdefault(clave.strip(), valor.strip().strip('"').strip("'"))


cargar_env()

MQTT_HOST = os.getenv("MQTT_HOST", "")
MQTT_PUERTO = int(os.getenv("MQTT_PUERTO", "8883"))
MQTT_USUARIO = os.getenv("MQTT_USUARIO", "")
MQTT_CONTRASENA = os.getenv("MQTT_CONTRASENA", "")
MQTT_TOPICO = os.getenv("MQTT_TOPICO", "fluidamente/v1/#")
MQTT_CA = os.getenv("MQTT_CA", "") or None
# Usuario de SOLO PUBLICAR (el mismo de la página web); lo usa simular_eventos.py --broker
MQTT_PUB_USUARIO = os.getenv("MQTT_PUB_USUARIO", "fluidamente-web")
MQTT_PUB_CONTRASENA = os.getenv("MQTT_PUB_CONTRASENA", "")

# InfluxDB es opcional: si faltan estas variables, el suscriptor solo usa el Data Lake.
INFLUX_URL = os.getenv("INFLUX_URL", "")
INFLUX_TOKEN = os.getenv("INFLUX_TOKEN", "")
INFLUX_ORG = os.getenv("INFLUX_ORG", "")
INFLUX_BUCKET = os.getenv("INFLUX_BUCKET", "")
