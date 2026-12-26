// Write a small, uncompressed ODF package locally. Only fixed filenames and
// XML text nodes are used. User content is never evaluated as a formula.
const encoder = new TextEncoder();
const crcTable = Array.from({ length: 256 }, (_, i) => {
  for (let j = 0; j < 8; j++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1;
  return i;
});
function archive(entries, mime) {
  const local = [],
    directory = [];
  let offset = 0,
    size = 0;
  const word = (n) => Uint8Array.of(n, n >>> 8),
    long = (n) => Uint8Array.of(n, n >>> 8, n >>> 16, n >>> 24);
  for (const [path, text] of entries) {
    const name = encoder.encode(path),
      body = encoder.encode(text);
    let crc = -1;
    for (const byte of body) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
    const common = [
      word(20),
      word(0),
      word(0),
      word(0),
      word(33),
      long(~crc),
      long(body.length),
      long(body.length),
      word(name.length),
      word(0),
    ];
    local.push(long(0x04034b50), ...common, name, body);
    directory.push(
      long(0x02014b50),
      word(20),
      ...common,
      word(0),
      word(0),
      word(0),
      long(0),
      long(offset),
      name,
    );
    offset += 30 + name.length + body.length;
    size += 46 + name.length;
  }
  return new Blob(
    [
      ...local,
      ...directory,
      long(0x06054b50),
      long(0),
      word(entries.length),
      word(entries.length),
      long(size),
      long(offset),
      word(0),
    ],
    { type: mime },
  );
}
const esc = (s) =>
  String(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const ns = [
  "office",
  "style",
  "text",
  "table",
  "draw",
  "presentation",
  "svg",
  "fo",
]
  .map(
    (n) =>
      "xmlns:" +
      n +
      '="urn:oasis:names:tc:opendocument:xmlns:' +
      ({ draw: "drawing", svg: "svg-compatible", fo: "xsl-fo-compatible" }[n] ||
        n) +
      ':1.0"',
  )
  .join(" ");
const paragraph = (s) =>
  String(s)
    .split("\n")
    .map((line) => "<text:p>" + esc(line) + "</text:p>")
    .join("");
function pack(kind, body, styles = "", master = "") {
  const mime = "application/vnd.oasis.opendocument." + kind;
  const content = `<office:document-content ${ns} xmlns:of="urn:oasis:names:tc:opendocument:xmlns:of:1.2" office:version="1.2"><office:automatic-styles>${styles}</office:automatic-styles><office:body><office:${kind}>${body}</office:${kind}></office:body></office:document-content>`;
  const stylesheet = `<office:document-styles ${ns} office:version="1.2">${master}</office:document-styles>`;
  const manifest = `<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2"><manifest:file-entry manifest:full-path="/" manifest:media-type="${mime}" manifest:version="1.2"/><manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/><manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/></manifest:manifest>`;
  return archive(
    [
      ["mimetype", mime],
      ["content.xml", content],
      ["styles.xml", stylesheet],
      ["META-INF/manifest.xml", manifest],
    ],
    mime,
  );
}
export function memo(title, body) {
  return pack(
    "text",
    '<text:h text:outline-level="1">' +
      esc(title) +
      "</text:h>" +
      paragraph(body),
  );
}
export function slides(sections) {
  const frame = (y, height, text) =>
    `<draw:frame svg:x="1.5cm" svg:y="${y}cm" svg:width="25cm" svg:height="${height}cm"><draw:text-box>${text}</draw:text-box></draw:frame>`;
  return pack(
    "presentation",
    sections
      .map(
        ({ heading, body }, i) =>
          `<draw:page draw:name="Slide ${i + 1}" draw:master-page-name="Tea">${frame(1, 3, '<text:p text:style-name="Title">' + esc(heading) + "</text:p>")}${frame(4, 10, paragraph(body))}</draw:page>`,
      )
      .join(""),
    '<style:style style:name="Title" style:family="paragraph"><style:text-properties fo:font-weight="bold" fo:font-size="32pt" fo:color="#165246"/></style:style>',
    '<office:automatic-styles><style:page-layout style:name="Wide"><style:page-layout-properties fo:page-width="28cm" fo:page-height="15.75cm" style:print-orientation="landscape"/></style:page-layout></office:automatic-styles><office:master-styles><style:master-page style:name="Tea" style:page-layout-name="Wide"/></office:master-styles>',
  );
}
export function columnName(n) {
  let name = "";
  while (n > 0) {
    n--;
    name = String.fromCharCode(65 + (n % 26)) + name;
    n = Math.floor(n / 26);
  }
  return name;
}
export function worksheet(rows, sum = -1) {
  const width = Math.max(0, ...rows.map((r) => r.length));
  if (!width || width > 40 || rows.length > 500)
    throw Error("Choose a table with 1–40 columns and up to 500 rows.");
  let total = 0;
  const data = rows
    .map(
      (r, i) =>
        "<table:table-row>" +
        r
          .map((value, j) => {
            if (i && j === sum) {
              if (
                !/^-?(0|[1-9]\d*)(\.\d+)?$/.test(value.trim()) ||
                value.trim().length > 15
              )
                throw Error(
                  "Choose a column of plain numbers below the first row.",
                );
              const n = Number(value);
              total += n;
              return `<table:table-cell office:value-type="float" office:value="${n}">${paragraph(value)}</table:table-cell>`;
            }
            return (
              '<table:table-cell office:value-type="string">' +
              paragraph(value) +
              "</table:table-cell>"
            );
          })
          .join("") +
        "</table:table-row>",
    )
    .join("");
  const col = columnName(sum + 1);
  if (
    sum >= 0 &&
    (rows.length < 2 ||
      !Number.isInteger(sum) ||
      rows.some((r) => r.length <= sum))
  )
    throw Error("Select a complete numeric column.");
  const footer =
    sum < 0
      ? ""
      : `<table:table-row>${"<table:table-cell/>".repeat(sum)}<table:table-cell table:formula="of:=SUM([.${col}2:.${col}${rows.length}])" office:value-type="float" office:value="${total}">${paragraph(total)}</table:table-cell></table:table-row>`;
  return pack(
    "spreadsheet",
    `<table:table table:name="Extract"><table:table-column table:number-columns-repeated="${width}"/>${data}${footer}</table:table>`,
  );
}
