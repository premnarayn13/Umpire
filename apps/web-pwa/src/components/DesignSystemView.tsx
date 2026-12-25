export function DesignSystemView() {
  const swatches = [
    { name: 'Lawn Green', hex: '#7CFC00', text: '#0F1F0D', role: 'Active glow, live indicators, highlight digits & key focus' },
    { name: 'Chartreuse', hex: '#7FFF00', text: '#0F1F0D', role: 'Active tab underlines, bright turf accents & hover pops' },
    { name: 'Cricket Green', hex: '#008000', text: '#FFFFFF', role: 'Primary buttons, active badges & interactive actions' },
    { name: 'Dark Green', hex: '#006400', text: '#FFFFFF', role: 'Sidebar, top header, hero banners & structural borders' },
    { name: 'Avocado Turf', hex: '#568203', text: '#FFFFFF', role: 'Table headers, card borders & natural grass bands' },
    { name: 'Moss Green', hex: '#4A5D23', text: '#FFFFFF', role: 'Grounded borders, muted labels & secondary accents' },
    { name: 'Warm Sandal', hex: '#EEDBB9', text: '#3D2C0F', role: 'Toss, extras, highlights & multi-team player badges' },
    { name: 'Turf Card', hex: '#F2FAE9', text: '#0F1F0D', role: 'Soft lawn-tinted card surface (zero harsh plain white)' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="hero-pitch-banner">
        <span className="badge badge-dark" style={{ marginBottom: 4 }}>OFFICIAL CRICKET TURF THEME</span>
        <div className="h-big">Your 6-Green Palette + Warm Sandal</div>
        <p className="desc-text" style={{ marginTop: 4 }}>
          Rich mowed-outfield backgrounds, stadium green headers, avocado/moss borders, and crisp `#7CFC00` / `#7FFF00` lawn-green highlights.
        </p>
      </div>

      <div className="card">
        <div className="section-heading">Color Swatches</div>
        <div className="grid-4">
          {swatches.map((s) => (
            <div key={s.name} style={{ border: '1.5px solid #4A5D23', borderRadius: 10, overflow: 'hidden', background: '#F2FAE9' }}>
              <div style={{ background: s.hex, color: s.text, padding: '18px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="sub-heading" style={{ color: s.text }}>{s.name}</span>
                <span className="num" style={{ fontSize: 11.5, fontWeight: 700 }}>{s.hex}</span>
              </div>
              <div style={{ padding: '8px 10px' }} className="muted-text">{s.role}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-heading">3-Level Font Hierarchy</div>
        <div className="card-light-green" style={{ padding: 12, borderRadius: 8 }}>
          <span className="badge badge-grass" style={{ marginBottom: 4 }}>FONT 1 · Big Heading · Outfit</span>
          <div className="h-big">Emerald Warriors vs Sandalwood Strikers</div>
        </div>
        <div className="card-light-green" style={{ padding: 12, borderRadius: 8 }}>
          <span className="badge badge-sandal" style={{ marginBottom: 4 }}>FONT 2 · Side Heading / Buttons · Plus Jakarta Sans</span>
          <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            <button className="btn btn-primary">Start Scoring</button>
            <button className="btn btn-light">Add Player</button>
            <button className="btn btn-sandal">Flip Coin</button>
            <button className="btn btn-outline">Options</button>
          </div>
        </div>
        <div className="card-light-green" style={{ padding: 12, borderRadius: 8 }}>
          <span className="badge badge-dark" style={{ marginBottom: 4 }}>FONT 3 · Content &amp; Stats · Inter (Tabular Nums)</span>
          <p className="desc-text" style={{ marginTop: 4 }}>
            Aligned numbers across every scorecard and table: <strong className="num">142/4 (17.3 ov) · CRR 8.11 · SR 168.8</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
