import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
export const isText = (s) => {
  if (!s || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return false;
  if (/[çğıöşüÇĞİÖŞÜ]/.test(s)) return true;
  if (/^[a-z0-9_.\-\/#:]+$/i.test(s) && !/ /.test(s)) return /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]{2,}$/.test(s) && !/^(Math|Date|Object|Array|JSON|Error|Number|String|Promise|Set|Map)$/.test(s);
  if (/^[\s.#:\-\w]*(rgba?|hsla?|px|%|deg|linear-gradient|var\()/.test(s)) return false;
  if (/^(?:[a-z-]+\s*:\s*[^;]+;\s*)+$/.test(s)) return false;          // css
  if (/^[a-z][\w-]*(\s+[a-z][\w-]*)*$/.test(s)) return false;           // class lists
  return / /.test(s);
};
export function collect(code) {
  const out = [];
  const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
  walk.fullAncestor(ast, (n, _s, anc) => {
    const p = anc[anc.length - 2];
    if (n.type === 'Literal' && p && ((p.type === 'Property' && p.key === n && !p.computed) || p.type === 'ImportDeclaration' || p.type === 'ExportNamedDeclaration' || p.type === 'ExportAllDeclaration' || p.type === 'ImportExpression' || (p.type === 'MemberExpression' && p.property === n) || p.type === 'BinaryExpression' && /^[=!]==?$/.test(p.operator) || p.type === 'SwitchCase')) return;
    if (n.type === 'Literal' && typeof n.value === 'string') out.push({ s: n.value, start: n.start, end: n.end, kind: 'lit', q: code[n.start] });
    if (n.type === 'TemplateElement') out.push({ s: n.value.cooked ?? n.value.raw, raw: n.value.raw, start: n.start, end: n.end, kind: 'tpl' });
  });
  return out;
}
// HTML parçaları (template içindeki >metin< ve title="..." gibi) ayrıca kesilir
export const pieces = (s) => {
  if (!/[<>]/.test(s)) return [s];
  const res = [];
  for (const m of s.matchAll(/>([^<>]+)</g)) res.push(m[1]);
  for (const m of s.matchAll(/(?:title|placeholder|aria-label|alt)="([^"]+)"/g)) res.push(m[1]);
  const lead = s.match(/^([^<>]+)</); if (lead) res.push(lead[1]);
  const tail = s.match(/>([^<>]+)$/); if (tail) res.push(tail[1]);
  return res;
};
