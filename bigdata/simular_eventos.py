"""Genera eventos de PRUEBA con el mismo formato que publica la página web.

Sirve para probar el flujo completo sin que un alumno tenga que leer.
Todos los eventos llevan origen="simulador" para poder separarlos de los reales.
A propósito incluye datos "sucios" (duplicados, valores fuera de rango, campos
faltantes, JSON roto, mayúsculas y puntuación) para demostrar la limpieza.

Uso:
    .venv\\Scripts\\python simular_eventos.py --broker   # publica en EMQX (necesita .env)
    .venv\\Scripts\\python simular_eventos.py --local    # escribe directo en RAW (sin internet)
"""
import argparse
import json
import random
import ssl
import time
import uuid
from datetime import datetime, timedelta, timezone

import configuracion as cfg
from suscriptor_mqtt import guardar_raw

ALUMNOS = [str(uuid.UUID(int=random.Random(i).getrandbits(128))) for i in range(6)]
PALABRAS = ["mariposa", "bicicleta", "elefante", "tortuga", "murciélago", "bi", "pla", "tren"]
TRANSCRIPCIONES_RARAS = {"bi": "Y.", "pla": "Pla.", "tren": "TREN"}
NIVELES = {"facil": (4, 8), "medio": (9, 16), "avanzado": (17, 30)}


def evento_lectura(cuando: datetime, rnd: random.Random) -> dict:
    nivel = rnd.choice(list(NIVELES))
    total = rnd.randint(*NIVELES[nivel])
    reconocidas = max(0, total - rnd.choice([0, 0, 0, 1, 2]))
    ppm = rnd.randint(35, 95)
    segundos = round(reconocidas / ppm * 60, 1) or 0.5
    return {
        "id_evento": str(uuid.uuid4()), "tipo": "lectura",
        "ts_cliente": cuando.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "zona_horaria": "America/Mazatlan", "version_app": "simulador-1", "origen": "simulador",
        "id_alumno": rnd.choice(ALUMNOS), "nivel": nivel, "modo": "normal", "frase": rnd.randint(1, 5),
        "total_palabras": total, "palabras_reconocidas": reconocidas, "segundos": segundos,
        "ppm": round(reconocidas / (segundos / 60)),
        "precision": round(reconocidas / total * 100),
        "aprobada": reconocidas == total,
        "palabras_fallidas": rnd.sample(PALABRAS[:5], total - reconocidas) if reconocidas < total else [],
    }


def evento_practica(cuando: datetime, rnd: random.Random) -> dict:
    objetivo = rnd.choice(PALABRAS)
    correcto = rnd.random() < 0.7
    escuchado = objetivo if correcto else TRANSCRIPCIONES_RARAS.get(objetivo, objetivo[:-1])
    return {
        "id_evento": str(uuid.uuid4()), "tipo": "practica_palabra",
        "ts_cliente": cuando.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "zona_horaria": "America/Mazatlan", "version_app": "simulador-1", "origen": "simulador",
        "id_alumno": rnd.choice(ALUMNOS), "modulo": "practica", "palabra_objetivo": objetivo,
        "transcripcion": escuchado, "alternativas": [escuchado], "correcto": correcto,
        "ms_respuesta": rnd.randint(900, 5200), "error_voz": None,
    }


def generar(cantidad: int, semilla: int = 15):
    """Devuelve una lista de (tópico, texto, momento) con algunos registros sucios."""
    rnd = random.Random(semilla)
    ahora = datetime.now(timezone.utc).replace(microsecond=0)
    salida = []
    for _ in range(cantidad):
        cuando = ahora - timedelta(days=rnd.randint(0, 27), hours=rnd.randint(0, 8), minutes=rnd.randint(0, 59))
        evento = evento_lectura(cuando, rnd) if rnd.random() < 0.6 else evento_practica(cuando, rnd)
        suciedad = rnd.random()
        if suciedad < 0.04 and evento["tipo"] == "lectura":
            evento["ppm"], evento["segundos"] = 1260, 0.2           # lectura cortada: PPM imposible
        elif suciedad < 0.07:
            evento.pop("id_alumno")                                 # sesión sin alumno
        elif suciedad < 0.09 and evento["tipo"] == "lectura":
            evento["ppm"] = str(evento["ppm"])                      # número llegado como texto
        texto = json.dumps(evento, ensure_ascii=False)
        topico = f"fluidamente/v1/{evento['tipo']}"
        salida.append((topico, texto, cuando))
        if rnd.random() < 0.05:                                     # reenvío QoS 1: duplicado
            salida.append((topico, texto, cuando + timedelta(seconds=2)))
    salida.append(("fluidamente/v1/lectura", '{"id_evento": "roto", "ppm": 50', ahora))  # JSON incompleto
    return salida


def main():
    parser = argparse.ArgumentParser()
    grupo = parser.add_mutually_exclusive_group(required=True)
    grupo.add_argument("--broker", action="store_true", help="publicar en el broker MQTT")
    grupo.add_argument("--local", action="store_true", help="escribir directo en la capa RAW")
    parser.add_argument("-n", "--cantidad", type=int, default=300)
    args = parser.parse_args()

    eventos = generar(args.cantidad)
    if args.local:
        for topico, texto, cuando in eventos:
            guardar_raw(topico, texto.encode("utf-8"), qos=1, recibido=cuando + timedelta(seconds=1))
        print(f"{len(eventos)} mensajes escritos en {cfg.RAW}")
        return

    import paho.mqtt.client as mqtt

    cliente = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=f"fluidamente-simulador-{uuid.uuid4().hex[:6]}")
    cliente.username_pw_set(cfg.MQTT_PUB_USUARIO, cfg.MQTT_PUB_CONTRASENA)
    cliente.tls_set(ca_certs=cfg.MQTT_CA, tls_version=ssl.PROTOCOL_TLS_CLIENT)
    cliente.connect(cfg.MQTT_HOST, cfg.MQTT_PUERTO)
    cliente.loop_start()
    for topico, texto, _ in eventos:
        cliente.publish(topico, texto, qos=1).wait_for_publish()
        time.sleep(0.02)
    cliente.loop_stop()
    print(f"{len(eventos)} mensajes publicados en {cfg.MQTT_HOST}")


if __name__ == "__main__":
    main()
