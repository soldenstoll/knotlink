import React, { useState } from 'react';
import './index.css';
import KnotGrid from './components/KnotGrid';
import BoardLayout, { Panel, Field, Segmented } from './components/BoardLayout';

const sizes = Array.from({ length: 20 }, (_, i) => i + 1);

function SizeSelect({ id, value, onChange }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className='select w-full'>
      {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
    </select>
  );
}

function MosaicMaker() {
  const [rows, setRows] = useState(5);
  const [cols, setCols] = useState(5);
  const [resetSignal, setResetSignal] = useState(0);
  const [assembleSignal, setAssembleSignal] = useState(0);
  const [importSignal, setImportSignal] = useState(false);
  const [exportSignal, setExportSignal] = useState(false);

  const panel = (
    <>
      <Panel title='Board setup' symbol='☷'>
        <div className='grid grid-cols-2 gap-3'>
          <Field label='Rows' htmlFor='rows'><SizeSelect id='rows' value={rows} onChange={setRows} /></Field>
          <Field label='Columns' htmlFor='cols'><SizeSelect id='cols' value={cols} onChange={setCols} /></Field>
        </div>
        <Field label='Mode'>
          <Segmented
            label='Mode'
            value={assembleSignal}
            onChange={setAssembleSignal}
            options={[{ value: 0, label: 'Edit' }, { value: 1, label: 'Assemble' }]}
          />
        </Field>
      </Panel>

      <Panel title='Import & export' symbol='↗'>
        <div className='flex gap-2'>
          <button className='btn flex-1' onClick={() => { setImportSignal(!importSignal); setExportSignal(false); }}>
            Import
          </button>
          <button className='btn flex-1' onClick={() => { setExportSignal(!exportSignal); setImportSignal(false); }}>
            Export
          </button>
        </div>
        <button className='btn btn-danger w-full' onClick={() => setResetSignal((resetSignal + 1) % 2)}>
          Clear board
        </button>
      </Panel>
    </>
  );

  return (
    <BoardLayout
      boardTitle={assembleSignal === 0 ? 'Build your diagram' : 'Assembled diagram'}
      badge={`${rows} × ${cols} mosaic`}
      help={<>
        <section className='ui-card'>
          <h2 className='ui-panel-title'><span aria-hidden='true'>ⓘ</span>How to build</h2>
          <ol className='ui-steps'>
            {['Choose your grid size and use Edit mode to place tiles.', 'Select a cell, then choose a tile from the library. Double-click a cell to clear it.', 'Switch to Assemble to view the strands together without gaps.'].map((step, index) =>
              <li key={step}><span>{index + 1}</span><p>{step}</p></li>)}
          </ol>
          <p className='ui-note'>Match strand endpoints along neighboring tile edges to form a closed diagram.</p>
        </section>
        <section className='ui-card'>
          <h2 className='ui-panel-title'><span aria-hidden='true'>↗</span>Take it to the game</h2>
          <p className='ui-note'>Export your mosaic, then use Load custom board in the Knotting–Unknotting Game. Tile 11 represents an unresolved crossing.</p>
        </section>
      </>}
      board={
        <KnotGrid rows={rows} cols={cols} resetSignal={resetSignal} assembleSignal={assembleSignal}
                  setCols={setCols} setRows={setRows} importSignal={importSignal} exportSignal={exportSignal} />
      }
      panel={panel}
    />
  );
}

export default MosaicMaker;
