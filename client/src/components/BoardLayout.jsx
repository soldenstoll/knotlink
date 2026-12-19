/** Shared editor shell, using the same panel arrangement as the game. */
function BoardLayout({ title, subtitle, board, panel, help, boardTitle, badge }) {
    return <main className="workspace-page mosaic-workspace">
        <div className="page-intro">
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="workspace-layout">
            <aside className="workspace-controls" aria-label="Mosaic controls">{panel}</aside>
            <section className="ui-card" aria-label="Mosaic editor">
                <div className="workspace-board-heading">
                    <div><p className="ui-eyebrow">Your mosaic</p><h2>{boardTitle}</h2></div>
                    <span className="ui-badge">{badge}</span>
                </div>
                {board}
            </section>
            <aside className="workspace-help" aria-label="Mosaic instructions">{help}</aside>
        </div>
    </main>;
}

export function Panel({ title, symbol, children }) {
    return <section className="ui-card">
        {title && <h2 className="ui-panel-title">{symbol && <span aria-hidden="true">{symbol}</span>}{title}</h2>}
        <div className="workspace-panel-content">{children}</div>
    </section>;
}

export function Field({ label, htmlFor, children }) {
    return <div className="workspace-field">
        {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
        {children}
    </div>;
}

export function Segmented({ label, options, value, onChange }) {
    return <div role="group" aria-label={label} className="workspace-segmented">
        {options.map(option => <button key={option.value} type="button" aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}>{option.label}</button>)}
    </div>;
}

export default BoardLayout;
