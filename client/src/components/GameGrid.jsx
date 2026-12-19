import { useState } from "react";
import './GameStyles.css';

function GameGrid({ board, rows, cols, canMove, pendingMove, setPendingMove }) {
  const [selectedCell, setSelectedCell] = useState(null);
  const pendingIndex = pendingMove ? pendingMove.row * cols + pendingMove.col : -1;
  const chooseResolution = tileValue => {
    setPendingMove({ row: Math.floor(selectedCell / cols), col: selectedCell % cols, tileValue });
    setSelectedCell(null);
  };

  return <div className="match-grid-area">
    <div className="match-mosaic" role="group" aria-label={`${rows} by ${cols} knot diagram`}
      style={{ '--mosaic-cols': cols }}>
      {board.map((tile, index) => {
        const pending = index === pendingIndex;
        const displayTile = pending ? pendingMove.tileValue : tile;
        const style = displayTile === 0 ? {} : { backgroundImage: `url(/images/T_${displayTile}.${displayTile === 11 ? 'jpg' : 'PNG'})` };
        const coordinate = `row ${Math.floor(index / cols) + 1}, column ${index % cols + 1}`;
        return tile === 11 ? <button key={index} type="button"
          className={`match-tile match-crossing ${pending ? 'match-tile-pending' : ''} ${selectedCell === index ? 'match-tile-selected' : ''}`}
          style={style} disabled={!canMove || Boolean(pendingMove)}
          aria-label={`${coordinate}: ${pending ? 'pending resolution' : 'unresolved crossing'}`}
          aria-pressed={pending || selectedCell === index}
          onClick={() => setSelectedCell(index)} />
          : <div key={index} className="match-tile" style={style} />;
      })}
    </div>
    <div className="match-grid-legend"><span />Highlighted tiles are unresolved crossings</div>
    {selectedCell !== null && canMove && !pendingMove && <div className="match-resolution">
      <p id="resolution-label">Resolve R{Math.floor(selectedCell / cols) + 1} · C{selectedCell % cols + 1}</p>
      <div className="match-resolution-options" role="group" aria-labelledby="resolution-label">
        {[9, 10].map(tile => <button key={tile} type="button" className="match-button" onClick={() => chooseResolution(tile)}>
          <img src={`/images/T_${tile}.PNG`} alt="" /><span>Vertical {tile === 9 ? "over" : "under"}</span>
        </button>)}
      </div>
      <button className="match-cancel" onClick={() => setSelectedCell(null)}>Cancel</button>
    </div>}
  </div>;
}

export default GameGrid;
