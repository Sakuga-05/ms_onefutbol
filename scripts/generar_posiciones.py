#!/usr/bin/env python3
"""Generate random player and ball coordinates and submit them through Socket.IO."""

import argparse
import os
import random
import time
from typing import Any

FIELD_LENGTH = 105.0
FIELD_WIDTH = 68.0


def random_position(
    match_id: int | None,
    rng: random.Random,
    player_id: int | None = None,
    ball_id: int | None = None,
) -> dict[str, Any]:
    position: dict[str, Any] = {
        "x": round(rng.uniform(0, FIELD_LENGTH), 2),
        "y": round(rng.uniform(0, FIELD_WIDTH), 2),
        "pelota": {
            "x": round(rng.uniform(0, FIELD_LENGTH), 2),
            "y": round(rng.uniform(0, FIELD_WIDTH), 2),
        },
    }
    if match_id is not None:
        position["partidoId"] = match_id
    if player_id is not None:
        position["jugadorId"] = player_id
    if ball_id is not None:
        position["pelotaId"] = ball_id
    return position


def submit_position(client: Any, position: dict[str, Any]) -> dict[str, Any]:
    result = client.call("crear_posicion_espacial", position, timeout=15)
    if not isinstance(result, dict) or result.get("ok") is not True:
        message = (
            result.get("error", "El servidor rechazó la posición.")
            if isinstance(result, dict)
            else "El servidor devolvió una respuesta inválida."
        )
        raise RuntimeError(message)
    return result


def run(
    match_id: int | None,
    count: int | None,
    interval: float,
    player_id: int | None,
    ball_id: int | None,
) -> None:
    import socketio

    socket_url = os.environ.get("SOCKET_URL", "http://localhost:3000").rstrip("/")
    client = socketio.Client(reconnection=False)

    rng = random.Random()
    try:
        client.connect(socket_url)
        index = 0
        while count is None or index < count:
            position = random_position(match_id, rng, player_id, ball_id)
            result = submit_position(client, position)
            updates = ", ".join(
                f"jugador={item['jugadorId']}" if item["jugadorId"] else
                f"pelota={item['pelotaId']}"
                for item in result["posiciones"]
            )
            print(f"Partido #{result['partidoId']}: coordenadas enviadas ({updates})")
            index += 1
            if count is None or index < count:
                time.sleep(interval)
    except KeyboardInterrupt:
        print("\nGeneración detenida por el usuario.")
    finally:
        if client.connected:
            client.disconnect()


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Genera coordenadas aleatorias en Python y las envía al backend "
            "mediante Socket.IO."
        )
    )
    parser.add_argument(
        "--partido-id",
        type=int,
        help=(
            "ID de un partido EN PROCESO. Si se omite, el backend selecciona "
            "aleatoriamente uno elegible."
        ),
    )
    parser.add_argument(
        "--jugador-id",
        type=int,
        help="Jugador del partido; si se omite, el backend elige uno elegible.",
    )
    parser.add_argument(
        "--pelota-id",
        type=int,
        help="Opcional: asignar también la posición a una pelota del partido.",
    )
    parser.add_argument(
        "--count",
        type=int,
        help="Cantidad máxima de posiciones; si se omite, genera indefinidamente.",
    )
    parser.add_argument(
        "--interval",
        type=float,
        default=1.0,
        help="Segundos entre posiciones (por defecto: 1).",
    )
    args = parser.parse_args()
    if args.partido_id is not None and args.partido_id <= 0:
        parser.error("--partido-id debe ser un entero positivo")
    if args.jugador_id is not None and args.jugador_id <= 0:
        parser.error("--jugador-id debe ser un entero positivo")
    if args.pelota_id is not None and args.pelota_id <= 0:
        parser.error("--pelota-id debe ser un entero positivo")
    if args.partido_id is None and (
        args.jugador_id is not None or args.pelota_id is not None
    ):
        parser.error("--jugador-id y --pelota-id requieren --partido-id")
    if args.count is not None and args.count < 1:
        parser.error("--count debe ser al menos 1")
    if args.interval < 0:
        parser.error("--interval no puede ser negativo")

    try:
        run(
            args.partido_id,
            args.count,
            args.interval,
            args.jugador_id,
            args.pelota_id,
        )
    except (ImportError, OSError, RuntimeError, TimeoutError, ValueError) as error:
        raise SystemExit(f"Error generando posiciones: {error}") from error


if __name__ == "__main__":
    main()
