import React from "react";

const INLINE = /(\*\*[^*]+\*\*)|(!\[[^\]]*\]\([^)]+\))|(~[^~\n]+~)|(\^[^^\n]+\^)|(\*[^*\n]+\*)/g;

function inline(text: string, highlight: boolean, keyBase: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  INLINE.lastIndex = 0;
  let i = 0;
  while ((m = INLINE.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const token = m[0];
    const k = `${keyBase}-i${i++}`;
    if (token.startsWith("**")) {
      const inner = token.slice(2, -2);
      nodes.push(
        highlight ? (
          <span key={k} className="seal-term">
            {inner}
          </span>
        ) : (
          <strong key={k}>{inner}</strong>
        )
      );
    } else if (token.startsWith("![")) {
      const mm = token.match(/!\[([^\]]*)\]\(([^)]+)\)/);
      if (mm) {
        nodes.push(
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={k}
            src={mm[2]}
            alt={mm[1] || "题图"}
            className="mx-auto my-3 max-h-[320px] w-auto rounded-lg border border-line object-contain"
          />
        );
      }
    } else if (token.startsWith("~")) {
      nodes.push(<sub key={k}>{token.slice(1, -1)}</sub>);
    } else if (token.startsWith("^")) {
      nodes.push(<sup key={k}>{token.slice(1, -1)}</sup>);
    } else if (token.startsWith("*")) {
      nodes.push(
        <em key={k} className="whitespace-nowrap">
          {token.slice(1, -1)}
        </em>
      );
    }
    last = m.index + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function TableBlock({ rows, id }: { rows: string[]; id: string }) {
  const parsed = rows
    .map((r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim()))
    .filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)));
  if (!parsed.length) return null;
  const [head, ...body] = parsed;
  return (
    <div className="my-3 overflow-x-auto">
      <table className="table3">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={`${id}-h${i}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, ri) => (
            <tr key={`${id}-r${ri}`}>
              {r.map((c, ci) => (
                <td key={`${id}-r${ri}c${ci}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function RichText({
  text,
  className = "",
  highlight = false,
}: {
  text: string;
  className?: string;
  highlight?: boolean;
}) {
  if (!text) return null;
  const lines = String(text).replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let buf: string[] = [];
  let tableBuf: string[] = [];

  const flushText = () => {
    if (!buf.length) return;
    const content = buf.join("\n");
    blocks.push(
      <p key={`p${blocks.length}`} className="whitespace-pre-wrap">
        {inline(content, highlight, `p${blocks.length}`)}
      </p>
    );
    buf = [];
  };
  const flushTable = () => {
    if (!tableBuf.length) return;
    blocks.push(<TableBlock key={`t${blocks.length}`} rows={tableBuf} id={`t${blocks.length}`} />);
    tableBuf = [];
  };

  for (const line of lines) {
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flushText();
      tableBuf.push(line);
    } else {
      flushTable();
      buf.push(line);
    }
  }
  flushText();
  flushTable();

  return <div className={`prose-bio ${className}`}>{blocks}</div>;
}
