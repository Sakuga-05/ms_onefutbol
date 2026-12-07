import random
import unittest
from typing import Any

from generar_posiciones import random_position, submit_position


class GeneratePositionsTests(unittest.TestCase):
    def test_generated_position_has_random_coordinates_and_match_context(self) -> None:
        position = random_position(10, random.Random(7))

        self.assertEqual(position["partidoId"], 10)
        self.assertGreaterEqual(position["x"], 0)
        self.assertLessEqual(position["x"], 105)
        self.assertGreaterEqual(position["y"], 0)
        self.assertLessEqual(position["y"], 68)
        self.assertGreaterEqual(position["pelota"]["x"], 0)
        self.assertLessEqual(position["pelota"]["x"], 105)
        self.assertGreaterEqual(position["pelota"]["y"], 0)
        self.assertLessEqual(position["pelota"]["y"], 68)
        self.assertNotEqual(
            (position["x"], position["y"]),
            (position["pelota"]["x"], position["pelota"]["y"]),
        )

    def test_match_can_be_selected_by_backend(self) -> None:
        position = random_position(None, random.Random(7))

        self.assertNotIn("partidoId", position)

    def test_generated_position_can_include_player_and_ball_targets(self) -> None:
        position = random_position(10, random.Random(7), player_id=100, ball_id=5)

        self.assertEqual(position["jugadorId"], 100)
        self.assertEqual(position["pelotaId"], 5)

    def test_position_is_submitted_through_socket_io_event(self) -> None:
        class FakeSocketClient:
            def __init__(self) -> None:
                self.event: str | None = None
                self.payload: dict[str, Any] | None = None

            def call(
                self, event: str, payload: dict[str, Any], timeout: int
            ) -> dict[str, object]:
                self.event = event
                self.payload = payload
                return {
                    "ok": True,
                    "partidoId": 10,
                    "posiciones": [
                        {"id": 1, "jugadorId": 100, "pelotaId": None},
                        {"id": 2, "jugadorId": None, "pelotaId": 5},
                    ],
                }

        client = FakeSocketClient()
        position = random_position(10, random.Random(7))

        result = submit_position(client, position)

        self.assertEqual(client.event, "crear_posicion_espacial")
        self.assertEqual(client.payload, position)
        self.assertTrue(result["ok"])
        self.assertEqual(result["partidoId"], 10)
        self.assertEqual(len(result["posiciones"]), 2)


if __name__ == "__main__":
    unittest.main()
