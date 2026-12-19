import { useRef, useState, useEffect } from "react";
import KnotInput from "./components/KnotInput";
import GameGrid from "./components/GameGrid";
import GameAPI from "./services/api";
import "./components/GameStyles.css";

const DEFAULT_BOARD = [0, 2, 5, 5, 1, 2, 11, 5, 1, 6, 6, 6, 2, 11, 4, 6, 3, 11, 4, 0, 3, 5, 4, 0, 0];
const playerName = player => player === "knotter" ? "Knotter" : "Unknotter";
const position = move => `R${move.row + 1} · C${move.col + 1}`;

function PanelTitle({ symbol, children }) {
    return <h2 className="match-panel-title"><span aria-hidden="true">{symbol}</span>{children}</h2>;
}

function CustomBoardDialog({ onClose, onLoad }) {
    const dialog = useRef(null);
    useEffect(() => {
        dialog.current.showModal();
    }, []);
    return <dialog ref={dialog} className="match-dialog" aria-labelledby="custom-board-title" onCancel={onClose}>
        <div className="match-dialog-heading">
            <h2 id="custom-board-title">Load a custom board</h2>
            <button className="match-button" aria-label="Close custom board" onClick={onClose}>×</button>
        </div>
        <p>Paste a rectangular array of tile numbers. Use -1 or 11 for unresolved crossings.</p>
        <KnotInput setter={onLoad} />
        <button className="match-button" onClick={onClose}>Cancel</button>
    </dialog>;
}

function KnottingUnknottingGame() {
    const [gameId, setGameId] = useState(null);
    const [rows, setRows] = useState(5);
    const [cols, setCols] = useState(5);
    const [board, setBoard] = useState(DEFAULT_BOARD);
    const [firstPlayer, setFirstPlayer] = useState("unknotter");
    const [currentPlayer, setCurrentPlayer] = useState("unknotter");
    const [pendingMove, setPendingMove] = useState(null);
    const [history, setHistory] = useState([]);
    const [loadBoard, setLoadBoard] = useState(false);
    const [gameOver, setGameOver] = useState(false);
    const [classification, setClassification] = useState(null);
    const [winner, setWinner] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [randomSize, setRandomSize] = useState(5);
    const [randomCrossings, setRandomCrossings] = useState(3);
    const [generating, setGenerating] = useState(false);
    const [notice, setNotice] = useState("");
    const customTrigger = useRef(null);
    const gameBegan = Boolean(gameId);
    const remaining = board.filter(tile => tile === 11).length;
    const busy = loading || generating;
    const maxRandomCrossings = Math.min(22, (randomSize - 2) ** 2);

    const generateRandomBoard = async () => {
        if (gameBegan || busy) return;
        setGenerating(true);
        setError(null);
        setNotice("");
        try {
            const result = await GameAPI.generateRandomBoard(randomSize, randomCrossings);
            setBoard(result.board.flat().map(tile => tile === -1 ? 11 : tile));
            setRows(result.rows);
            setCols(result.cols);
            setPendingMove(null);
            setHistory([]);
            setNotice(`Generated a ${result.rows} × ${result.cols} board with ${result.unresolved_count} unresolved crossings. Start the game when ready.`);
        } catch (err) {
            setError(err.name === "TimeoutError"
                ? "Board generation timed out. Try again or choose fewer crossings."
                : `Failed to generate board: ${err.message}`);
        } finally {
            setGenerating(false);
        }
    };

    const classify = async id => {
        const result = await GameAPI.classifyBoard(id);
        setClassification(result.classification);
        setWinner(result.winner);
    };

    const startGame = async () => {
        if (busy) return;
        setNotice("");
        setLoading(true);
        setError(null);
        try {
            const board2D = Array.from({ length: rows }, (_, row) =>
                board.slice(row * cols, (row + 1) * cols).map(tile => tile === 11 ? -1 : tile));
            const response = await GameAPI.createGame(board2D, firstPlayer);
            setGameId(response.game_id);
            setCurrentPlayer(response.status.current_player);
            setHistory([]);
            setPendingMove(null);
            setGameOver(response.status.game_over);
            if (response.status.game_over) await classify(response.game_id);
        } catch (err) {
            setError(`Failed to start game: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const submitMove = async () => {
        if (!gameId || !pendingMove || loading) return;
        setLoading(true);
        setError(null);
        try {
            const response = await GameAPI.makeMove(gameId, pendingMove.row, pendingMove.col, pendingMove.tileValue);
            if (!response.success) throw new Error(response.message || "Move failed");
            const status = response.status;
            setBoard(status.board.flat().map(tile => tile === -1 ? 11 : tile));
            setHistory(previous => [...previous, { ...pendingMove, player: currentPlayer }]);
            setCurrentPlayer(status.current_player);
            setPendingMove(null);
            setGameOver(status.game_over);
            if (status.game_over) await classify(gameId);
        } catch (err) {
            setError(`Failed to submit move: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const resetGame = async () => {
        setLoading(true);
        setError(null);
        try {
            if (gameId) await GameAPI.deleteGame(gameId);
            setGameId(null);
            setGameOver(false);
            setWinner(null);
            setClassification(null);
            setPendingMove(null);
            setHistory([]);
            setRows(5);
            setCols(5);
            setBoard(DEFAULT_BOARD);
            setNotice("");
        } catch (err) {
            setError(`Failed to reset game: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const closeCustom = () => {
        setLoadBoard(false);
        requestAnimationFrame(() => customTrigger.current?.focus());
    };

    const loadCustomBoard = (cells, nextRows, nextCols) => {
        if (!Number.isInteger(nextRows) || !Number.isInteger(nextCols) || nextRows < 1 || nextCols < 1 || cells.length !== nextRows * nextCols) {
            setError("Use a nonempty rectangular array of tile numbers.");
            return;
        }
        setBoard(cells);
        setRows(nextRows);
        setCols(nextCols);
        setPendingMove(null);
        setError(null);
        setNotice("");
        closeCustom();
    };

    const status = gameOver ? (winner ? `${playerName(winner)} wins!` : "All crossings resolved")
        : gameBegan ? `${playerName(currentPlayer)}’s turn` : "Start game to play";
    const caption = gameOver ? "The final diagram decides the winner."
        : !gameBegan ? "Choose who goes first, then start your game"
        : pendingMove ? `${position(pendingMove)} selected. Submit to confirm your resolution.`
        : "Select a highlighted crossing, then choose over or under";

    return <main className="knot-match">
        {error && <div className="match-error" role="alert">{error}</div>}
        <div className="match-layout">
            <aside className="match-card match-setup" aria-label="Game setup">
                <PanelTitle symbol="☷">Game setup</PanelTitle>
                <div className="match-section">
                    <span className="match-label">{gameBegan ? "Current diagram" : "Starting diagram"}</span>
                    <div className="match-board-details"><strong>{rows} × {cols} mosaic</strong><span>{remaining} unresolved crossings</span></div>
                </div>
                {!gameBegan && <fieldset className="match-section match-random" disabled={busy}>
                    <legend className="match-label">Random board</legend>
                    <div className="match-random-fields">
                        <label htmlFor="random-grid-size">Grid size
                            <select id="random-grid-size" value={randomSize} onChange={event => {
                                const size = Number(event.target.value);
                                setRandomSize(size);
                                setRandomCrossings(value => Math.min(value, 22, (size - 2) ** 2));
                            }}>
                                {[4, 5, 6, 7, 8, 9, 10].map(size => <option key={size} value={size}>{size} × {size}</option>)}
                            </select>
                        </label>
                        <label htmlFor="random-crossings">Crossings
                            <select id="random-crossings" value={randomCrossings} onChange={event => setRandomCrossings(Number(event.target.value))}>
                                {Array.from({ length: maxRandomCrossings }, (_, i) => i + 1).map(count => <option key={count} value={count}>{count}</option>)}
                            </select>
                        </label>
                    </div>
                    <button className="match-button" onClick={generateRandomBoard} disabled={busy}>
                        {generating ? "Generating…" : "Generate random board"}
                    </button>
                    <p className="match-generation-notice" role="status">{generating ? "Generating your random board…" : notice}</p>
                </fieldset>}
                <fieldset className="match-section" disabled={gameBegan || busy}>
                    <legend className="match-label">Who goes first?</legend>
                    <div className="match-choices">
                        {["unknotter", "knotter"].map(player => <button key={player} type="button" aria-pressed={firstPlayer === player}
                            onClick={() => setFirstPlayer(player)}>{playerName(player)}</button>)}
                    </div>
                </fieldset>
                <div className="match-section match-setup-actions">
                    {!gameBegan ? <>
                        <button className="match-button match-primary" onClick={startGame} disabled={busy}>{loading ? "Starting…" : "▷ Start game"}</button>
                        <button ref={customTrigger} className="match-button" onClick={() => setLoadBoard(true)} disabled={busy}>Load custom board</button>
                    </> : <>
                        <span className="match-session"><span />{gameOver ? "Match complete" : "Local two-player match"}</span>
                        <button className="match-button" onClick={resetGame} disabled={loading}>{gameOver ? "Play again" : "Reset game"}</button>
                    </>}
                </div>
                {gameBegan && <div className="match-objectives">
                    <p><strong>Knotter</strong>Keep the final diagram knotted</p>
                    <p><strong>Unknotter</strong>Make the final diagram the unknot</p>
                </div>}
            </aside>

            <section className="match-card match-board" aria-label="Game board">
                <div className="match-board-heading">
                    <div role="status"><span className="match-label">{gameOver ? "Final diagram" : gameBegan ? `Move ${history.length + 1}` : "Initial board"}</span><h2>{status}</h2></div>
                    <span className="match-count"><strong>{remaining}</strong> unresolved</span>
                </div>
                <GameGrid key={`${gameId ?? "setup"}-${rows}-${cols}`} rows={rows} cols={cols} board={board} canMove={gameBegan && !gameOver && !loading}
                    pendingMove={pendingMove} setPendingMove={setPendingMove} />
                <p className="match-caption" aria-live="polite">{loading && gameOver ? "Classifying the final diagram…" : caption}</p>
                {gameOver ? <div className="match-result" role="status">
                    {classification ? <><strong>Result: {classification.is_unknot ? "Unknot" : "Knot"}</strong><p>{classification.reason}</p></>
                        : <><p>{loading ? "Checking the knot…" : "The result is not available yet."}</p><button className="match-button" disabled={loading} onClick={async () => {
                            setLoading(true);
                            setError(null);
                            try { await classify(gameId); } catch (err) { setError(`Failed to classify board: ${err.message}`); } finally { setLoading(false); }
                        }}>Retry classification</button></>}
                </div> : <div className="match-board-actions">
                    <button className="match-button match-primary" onClick={submitMove} disabled={!pendingMove || loading}>✓ Submit move</button>
                    <button className="match-button" onClick={() => setPendingMove(null)} disabled={!pendingMove || loading}>↶ Undo selection</button>
                </div>}
            </section>

            <div className="match-sidebar">
                <aside className="match-card" aria-label="Move history">
                    <div className="match-history-heading"><PanelTitle symbol="↶">Move history</PanelTitle><span className="match-history-count">{String(history.length).padStart(2, "0")}</span></div>
                    {history.length ? <ol className="match-history">
                        {history.map((move, index) => <li key={index}>
                            <span className="match-move-number">{String(index + 1).padStart(2, "0")}</span>
                            <div><strong>{playerName(move.player)}</strong><span>{move.tileValue === 9 ? "Vertical under" : "Vertical over"} · {position(move)}</span></div>
                            <img src={`/images/T_${move.tileValue}.PNG`} alt="" />
                        </li>)}
                    </ol> : <div className="match-history-empty"><span aria-hidden="true">⌁</span><strong>No moves yet</strong><p>Each confirmed crossing<br />will appear here</p></div>}
                </aside>
                <aside className="match-card" aria-label="How to play">
                    <PanelTitle symbol="ⓘ">How to play</PanelTitle>
                    <ol className="match-instructions">
                        {["Select an unresolved, highlighted crossing on the diagram.", "Choose whether the vertical strand passes over or under the horizontal strand. Submit your move, then swap turns.", "Resolve every crossing. Knotter wins if the result is a knot; Unknotter wins if it is the unknot."].map((text, i) =>
                            <li key={i}><span>{i + 1}</span><p>{text}</p></li>)}
                    </ol>
                    <p className="match-rule-note">Both players can choose either resolution on any turn.</p>
                </aside>
            </div>
        </div>
        {loadBoard && <CustomBoardDialog onClose={closeCustom} onLoad={loadCustomBoard} />}
    </main>;
}

export default KnottingUnknottingGame;
