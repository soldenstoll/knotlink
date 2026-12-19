"""Run with: .venv/bin/python -m unittest discover -s server -p 'test_*.py'."""
import random
import unittest
from unittest.mock import patch

from random_board import generate_board, count_components, GenerationExhausted


def independent_component_count(board):
    """Union/find oracle over tile strands, separate from endpoint tracing."""
    strands = {
        0: [], 1: [('W', 'S')], 2: [('E', 'S')],
        3: [('N', 'E')], 4: [('W', 'N')], 5: [('W', 'E')],
        6: [('N', 'S')], 7: [('W', 'S'), ('N', 'E')],
        8: [('E', 'S'), ('N', 'W')], -1: [('N', 'S'), ('W', 'E')],
    }
    parents, edges = {}, {}
    for row, tiles in enumerate(board):
        for col, tile in enumerate(tiles):
            for strand, ports in enumerate(strands[tile]):
                node = (row, col, strand)
                parents[node] = node
                for port in ports:
                    edges[row, col, port] = node

    def root(node):
        while parents[node] != node:
            node = parents[node]
        return node

    for (row, col, port), node in edges.items():
        dr, dc, opposite = {'N': (-1, 0, 'S'), 'S': (1, 0, 'N'),
                            'W': (0, -1, 'E'), 'E': (0, 1, 'W')}[port]
        neighbor = edges[row + dr, col + dc, opposite]
        parents[root(node)] = root(neighbor)
    return len({root(node) for node in parents})


class GeneratorTests(unittest.TestCase):
    def test_sizes_counts_and_closed_single_component(self):
        # Edge oracle raises on open endpoints and distinguishes crossing
        # strands even when their tiles touch the same occupied region.
        for size, crossings in [(4, 1), (4, 4), (5, 3), (5, 8),
                                (6, 5), (8, 8), (10, 8), (10, 22)]:
            for seed in range(10):
                with self.subTest(size=size, crossings=crossings, seed=seed):
                    board = generate_board(size, crossings, rng=random.Random(seed))
                    self.assertEqual(len(board), size)
                    self.assertTrue(all(len(row) == size for row in board))
                    self.assertEqual(sum(row.count(-1) for row in board), crossings)
                    self.assertTrue(all(tile in range(-1, 9) for row in board for tile in row))
                    self.assertEqual(independent_component_count(board), 1)
                    self.assertEqual(count_components(board), 1)

    def test_random_boards_vary(self):
        boards = {repr(generate_board(10, 8, rng=random.Random(seed))) for seed in range(8)}
        self.assertGreater(len(boards), 1)

    def test_validator_detects_separate_loops_and_open_ends(self):
        self.assertEqual(count_components([[2, 1], [3, 4]]), 1)
        self.assertEqual(count_components([[2, 1, 2, 1], [3, 4, 3, 4]]), 2)
        with self.assertRaises(ValueError):
            count_components([[5]])

    def test_invalid_options(self):
        for size, crossings in [(3, 1), (11, 1), (5.0, 3), (True, 3),
                                (5, 0), (5, 10), (10, 23), (5, '3'), (5, None)]:
            with self.subTest(size=size, crossings=crossings), self.assertRaises(ValueError):
                generate_board(size, crossings)

    def test_retry_and_time_budgets(self):
        for options in [{'max_attempts': 0}, {'timeout': 0}]:
            with self.assertRaises(GenerationExhausted):
                generate_board(5, 3, **options)


class RandomBoardAPITests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # API tests do not require MongoDB or the classification service.
        with patch('database.init_db'):
            import server
        cls.api = server
        cls.client = server.app.test_client()

    def setUp(self):
        self.api.active_games.clear()

    def test_generate_start_and_resolve(self):
        response = self.client.post('/api/board/random', json={'size': 10, 'crossings': 8})
        self.assertEqual(response.status_code, 200)
        result = response.get_json()
        self.assertEqual((result['rows'], result['cols'], result['unresolved_count'], result['num_components']), (10, 10, 8, 1))
        self.assertEqual(independent_component_count(result['board']), 1)
        self.assertEqual(len(self.api.active_games), 0)
        game = self.client.post('/api/game/new', json={
            'board': result['board'], 'starting_player': 'unknotter',
        })
        self.assertEqual(game.status_code, 201)
        game_id = game.get_json()['game_id']
        moves = [(r, c) for r, row in enumerate(result['board'])
                 for c, tile in enumerate(row) if tile == -1]
        for index, (row, col) in enumerate(moves):
            response = self.client.post(f'/api/game/{game_id}/move', json={
                'row': row, 'col': col, 'new_tile': 9 if index % 2 else 10,
            })
            self.assertEqual(response.status_code, 200)
            status = response.get_json()['status']
            self.assertEqual(status['unresolved_count'], 7 - index)
        self.assertTrue(status['game_over'])

    def test_defaults(self):
        response = self.client.post('/api/board/random', json={})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()['unresolved_count'], 3)

    def test_invalid_requests(self):
        for body in [[], None, {'size': 100}, {'crossings': 100}, {'size': '5'}]:
            response = self.client.post('/api/board/random', json=body)
            self.assertEqual(response.status_code, 400)
            self.assertIn('error', response.get_json())
        response = self.client.post('/api/board/random', data='{', content_type='application/json')
        self.assertEqual(response.status_code, 400)

    def test_exhausted_generation_returns_actionable_error(self):
        with patch.object(self.api, 'generate_board', side_effect=GenerationExhausted('Try fewer crossings.')):
            response = self.client.post('/api/board/random', json={'size': 5, 'crossings': 3})
        self.assertEqual(response.status_code, 422)
        self.assertIn('Try fewer crossings', response.get_json()['error'])
        self.assertEqual(len(self.api.active_games), 0)


if __name__ == '__main__':
    unittest.main()
