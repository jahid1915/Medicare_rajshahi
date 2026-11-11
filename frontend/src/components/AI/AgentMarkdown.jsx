import React from 'react';
// Small safe renderer: no HTML evaluation, images, or arbitrary URL protocols.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link && (/^\/(?!\/)/.test(link[2]) || /^https:\/\//i.test(link[2]))) return <a key={i} href={link[2]} rel="noreferrer">{link[1]}</a>;
    return part;
  });
}
export default function AgentMarkdown({ text }) {
  return <div className="agent-prose">{text.split(/\n\n+/).map((block, i) => {
    const lines = block.split('\n');
    if (lines.every(line => /^[-*] /.test(line))) return <ul key={i}>{lines.map((line, j) => <li key={j}>{inline(line.slice(2))}</li>)}</ul>;
    if (/^#{1,4} /.test(block)) return <h3 key={i}>{inline(block.replace(/^#{1,4} /, ''))}</h3>;
    return <p key={i}>{inline(block)}</p>;
  })}</div>;
}
