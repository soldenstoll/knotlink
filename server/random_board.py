"""Generate game shadows using the tile-by-tile method in knot_mosaics.

Adapted from Mosaic.potential_tiles/random_mosaic in
https://github.com/andrew-tawfeek/knot_mosaics/blob/main/wild_mosaics.py
No Sage objects are needed: tiles are selected by their edge connections,
then checked by tracing strands rather than by counting touching tiles.
"""

import random
import time

# Each pair is one strand inside a tile. Crossings connect opposite edges;
# tiles 7 and 8 have two bent strands and must not become unresolved crossings.
STRANDS = {
    0: (), 1: (("W", "S"),), 2: (("E", "S"),),
    3: (("N", "E"),), 4: (("W", "N"),),
    5: (("W", "E"),), 6: (("N", "S"),),
    7: (("S", "W"), ("N", "E")),
    8: (("S", "E"), ("W", "N")),
    -1: (("N", "S"), ("W", "E")),
}
PORTS = {tile: {port for strand in strands for port in strand}
         for tile, strands in STRANDS.items()}
DIRECTIONS = {"N": (-1, 0, "S"), "S": (1, 0, "N"),
              "W": (0, -1, "E"), "E": (0, 1, "W")}
MIN_SIZE, MAX_SIZE, MAX_CROSSINGS = 4, 10, 22


class GenerationExhausted(Exception):
    """No matching board was found within the request budget."""


def validate_options(size, crossings):
    if type(size) is not int or not MIN_SIZE <= size <= MAX_SIZE:
        raise ValueError(f"Grid size must be an integer from {MIN_SIZE} to {MAX_SIZE}.")
    limit = min(MAX_CROSSINGS, (size - 2) ** 2)
    if type(crossings) is not int or not 1 <= crossings <= limit:
        raise ValueError(f"Crossings must be an integer from 1 to {limit} for this grid size.")


def count_components(board):
    """Validate every endpoint and count closed strands (not occupied regions)."""
    if not board or not board[0] or any(len(row) != len(board[0]) for row in board):
        raise ValueError("Board must be a nonempty rectangle.")
    height, width = len(board), len(board[0])
    adjacency = {}
    for row in range(height):
        for col in range(width):
            tile = board[row][col]
            if tile not in STRANDS:
                raise ValueError("Unexpected tile in generated board.")
            for a, b in STRANDS[tile]:
                for port, partner in ((a, b), (b, a)):
                    dr, dc, opposite = DIRECTIONS[port]
                    nr, nc = row + dr, col + dc
                    if not (0 <= nr < height and 0 <= nc < width) or opposite not in PORTS[board[nr][nc]]:
                        raise ValueError("Board contains an unmatched or open endpoint.")
                    adjacency[row, col, port] = ((row, col, partner), (nr, nc, opposite))
    seen = set()
    components = 0
    for node in adjacency:
        if node in seen:
            continue
        components += 1
        stack = [node]
        while stack:
            current = stack.pop()
            if current not in seen:
                seen.add(current)
                stack.extend(adjacency[current])
    return components


def _options():
    choices = {}
    for north in (False, True):
        for west in (False, True):
            for bottom in (False, True):
                for right in (False, True):
                    choices[north, west, bottom, right] = [
                        tile for tile, ports in PORTS.items()
                        if ("N" in ports) == north and ("W" in ports) == west
                        and not (bottom and "S" in ports)
                        and not (right and "E" in ports)
                    ]
                    # The notebook samples both 9 and 10; both become -1 here.
                    if -1 in choices[north, west, bottom, right]:
                        choices[north, west, bottom, right].append(-1)
    return choices


OPTIONS = _options()


def generate_board(size=5, crossings=3, *, rng=None, max_attempts=20000, timeout=3.0):
    """Return an unresolved single-component board, or fail within a budget.

    Sampling is not uniform over all possible knot shadows. Candidates need
    enough four-port tiles and a single component; some settings can fail.
    """
    validate_options(size, crossings)
    rng = rng if rng is not None else random.Random()
    deadline = time.monotonic() + timeout
    for _ in range(max_attempts):
        if time.monotonic() >= deadline:
            break
        board = [[0] * size for _ in range(size)]
        four_port_tiles = []
        complete = True
        for row in range(size):
            for col in range(size):
                north = row > 0 and "S" in PORTS[board[row - 1][col]]
                west = col > 0 and "E" in PORTS[board[row][col - 1]]
                # Match the notebook: don't start isolated interior strands.
                if not north and not west and 0 < row < size - 1 and 0 < col < size - 1:
                    continue
                options = OPTIONS[north, west, row == size - 1, col == size - 1]
                if not options:
                    complete = False
                    break
                tile = rng.choice(options)
                board[row][col] = tile
                if tile in (7, 8, -1):
                    four_port_tiles.append((row, col))
            if not complete:
                break
        if complete and len(four_port_tiles) >= crossings:
            # All three four-port tiles have identical external connections.
            # Choose exactly the requested number of crossings, keeping the
            # remaining four-port tiles as randomly paired curves (7 or 8).
            crossing_positions = set(rng.sample(four_port_tiles, crossings))
            for row, col in four_port_tiles:
                board[row][col] = -1 if (row, col) in crossing_positions else rng.choice((7, 8))
            if count_components(board) == 1:
                return board
    raise GenerationExhausted(
        "Could not find a connected board with these settings in time. "
        "Try again, choose fewer crossings, or use a larger grid."
    )
