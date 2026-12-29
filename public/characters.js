export const names = ["Citrine", "Lagoon", "Berry", "Lilac", "Ember", "Mint"];
const colors = [
  ["#ffdf75", "#f39940", "#f45378"],
  ["#66dafa", "#358dd6", "#ffbd58"],
  ["#ff98c6", "#ee538d", "#83f7da"],
  ["#cdb4ff", "#895de6", "#ffce62"],
  ["#ff9468", "#c64357", "#80eeff"],
  ["#8af6c9", "#38b9ad", "#ad8bff"],
];
export function characterIndex(name) {
  return Array.from(name).reduce(
    (v, c) => (v * 31 + c.codePointAt(0)) % names.length,
    0,
  );
}
const hats = [
  '<path fill="#ffe26a" d="M6 1h1v2h2V1h2v2h2V1h1v4H6z"/><path fill="#f05588" d="M9 3h2v1H9z"/>',
  '<path fill="#1c3251" d="M3 9h14v3h-2v1h-4V11H9v2H5v-1H3z"/><path fill="#97ffff" d="M5 10h2v1H5zm6 0h2v1h-2z"/>',
  '<path fill="#ea3759" d="M12 2h2v1h1V2h2v4h-2V5h-1v1h-2z"/><path fill="#ffde6b" d="M14 3h1v2h-1z"/>',
  '<path fill="#4e3789" d="M6 1h5v1h2v2h2v1h2v1H3V5h3V3h2V2H6z"/><path fill="#ffe26a" d="M6 4h9v1H6z"/>',
  '<path fill="#f34650" d="M3 5h14v2H3zm13 1h4v1h-4zm1 1h2v2h-2z"/><path fill="#fff3d7" d="M9 5h2v2H9z"/>',
  '<path fill="#28ab88" d="M9 3h2v3H9z"/><path fill="#a8ff74" d="M5 1h3v1h2v2H7V3H5zm5 1h2V1h3v2h-2v1h-3z"/>',
];
export function photoFrame(index) {
  const [tint, shade, accent] = colors[index];
  const offsets = ["8 0", "8 -7", "4 -1", "6 0", "4 -3", "7 0"];
  return `<svg viewBox="0 0 36 36" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#16132d" fill-rule="evenodd" d="M6 2h24v2h3v3h2v23h-2v2h-3v2H6v-2H3v-2H1V7h2V4h3z M5 6v24h26V6z"/>
    <path fill="${shade}" fill-rule="evenodd" d="M7 3h22v2h3v3h2v20h-2v3h-3v2H7v-2H4v-3H2V8h2V5h3z M4 5v26h28V5z"/>
    <path fill="${tint}" d="M7 3h22v2H7zM4 5h2v2H4zM2 8h2v17H2zM30 5h2v2h-2zM8 31h20v1H8z"/>
    <path fill="#fff" d="M4 5h2v2H4zM2 8h1v6H2zM7 3h5v1H7z"/>
    <path fill="${accent}" d="M25 31h4v-2h3v3h-3v1h-4zM5 29h2v2H5z"/>
    <g transform="translate(${offsets[index]})">${hats[index]}</g>
  </svg>`;
}
export function character(name, index = characterIndex(name)) {
  const [tint, shade, scarf] = colors[index];
  const palette = {
    x: "#16132d",
    a: tint,
    b: shade,
    c: scarf,
    w: "#fff5e6",
    h: "#ffffff",
    p: "#ff8599",
    y: "#ffe261",
  };
  const rows = [
    "                    ",
    "     xxxxxxxxxx     ",
    "   xxhhhhhhhhhhxx   ",
    "  xhhhhhhhhhhhhhhx  ",
    "  xwwhhhhhhhhhhwwx  ",
    "  xwwwwwwwwwwwwwax  ",
    "  xwwwwwwwwwwwwwax  ",
    "  xwwwxxwwwwxxwwax  ",
    "  xwwwxxwwwwxxwwax  ",
    "  xwppwwxwwxwwppax  ",
    "  xwwwwwwxxwwwwaax  ",
    "  xawwwwwwwwwwaaax  ",
    "   xaaaaaaaaaaabx   ",
    "  xwxxccccccccxxwx  ",
    "  xwwxcccyycccwwax  ",
    "   xxaacccccaaaxx   ",
    "     xbbbbbbbbx     ",
    "     xxxxxxxxxx     ",
    "     xbbx  xbbx     ",
    "     xxxx  xxxx     ",
  ];
  const pixels = Object.entries(palette)
    .map(([symbol, fill]) => {
      const path = rows
        .map((row, y) =>
          Array.from(row, (v, x) =>
            v === symbol ? `M${x} ${y + 2}h1v1h-1Z` : "",
          ).join(""),
        )
        .join("");
      return path ? `<path fill="${fill}" d="${path}"/>` : "";
    })
    .join("");
  return `<svg class="sprite" viewBox="0 0 20 22" shape-rendering="crispEdges" aria-hidden="true">${pixels}${hats[index]}</svg>`;
}
export const hills = `<svg class="hills" viewBox="0 0 340 90" preserveAspectRatio="none" shape-rendering="crispEdges" aria-hidden="true">
<path fill="#f083a2" d="M0 70h38v-5h23v-5h12v5h22v-8h29v-6h10v-6h19v6h16v4h18v-8h12v-8h11v-6h8v-7h12v6h6v6h8v5h11v7h24v-9h14v-8h20v9h10v6h17v42H0Z"/>
<path fill="#ba537e" d="M0 81h72v-5h24v-6h10v-5h20v5h9v4h13v-7h20v-6h8v-7h13v5h12v5h9v4h21v-9h30v-6h18v-5h10v-7h9v-5h6v-9h12v9h8v6h16v48H0Z"/>
<path fill="#753b61" d="M0 86h120v-7h72v-4h36v-5h30v-4h12v3h29v6h41v15H0Z"/>
<path fill="#492647" d="M284 69v-7h-7v-3h4v-4h-2v-2h4v-5h2v-5h2v5h2v5h4v2h-2v4h4v3h-7v7zm32 7V57h-9v-4h4v-6h-2v-4h5v-6h2v-7h3v7h3v6h4v4h-2v6h5v4h-9v19zM175 84V65h-8v-3h4v-4h-2v-3h4v-6h2v-5h3v5h2v6h4v3h-2v4h4v3h-8v19z"/>
<path fill="#fff3d6" d="M204 13h8v-3h7V7h9v4h4v2h4v2h-32ZM275 22h7v-4h7v-3h8v3h5v4h5v2h-32Z"/>
<path fill="#fff4b0" d="M192 26h2v-2h1v2h2v1h-2v2h-1v-2h-2zm69-17h2V6h1v3h2v1h-2v2h-1v-2h-2zm45 44h2v-2h1v2h2v1h-2v2h-1v-2h-2zm-109 9h1v1h-1zm-10-49h1v1h-1zm63 17h1v1h-1zm18 11h1v1h-1zm54-27h1v1h-1z"/></svg>`;
