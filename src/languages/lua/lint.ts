import type { Diag } from '../types.ts';

/**
 * Vérification structurelle du code Lua (pas un interpréteur) : blocs function/if/do/repeat…end/until,
 * parenthèses, crochets, accolades, chaînes et commentaires longs non fermés, goto en Lua 5.1.
 */
const EXPR_PREV = new Set(['=', '(', ',', '{', '[', '+', '-', '*', '/', '%', '^', '#', '<', '>', '~', '.', 'return', 'and', 'or', 'not']);

export function lintLua(src: string, version = '5.4'): Diag[] {
  const out: Diag[] = [];
  const st: { k: string; l: number; c: number }[] = [];
  const n = src.length;
  let i = 0, line = 1, ls = 0;
  const err = (msg: string, l: number, c: number, len = 1) =>
    out.push({ line: l, col: c + 1, endCol: c + 1 + Math.max(1, len), msg, sev: 'error' });
  const isBracket = (k: string) => '([{'.includes(k);
  const luau = version === 'luau';
  let prev = ''; // dernier élément lu : permet de reconnaître un « if » utilisé comme expression (Luau)

  const skipLong = (afterOpen: number, eqs: string, what: string) => {
    const close = ']' + eqs + ']';
    const at = src.indexOf(close, afterOpen);
    const end = at < 0 ? n : at + close.length;
    const l0 = line, c0 = i - ls;
    for (let k = i; k < end; k++) if (src[k] === '\n') { line++; ls = k + 1; }
    if (at < 0) err(what + ' non fermé(e)', l0, c0, 2);
    i = end;
  };

  while (i < n) {
    const ch = src[i];
    if (ch === '\n') { line++; i++; ls = i; continue; }
    if (ch === ' ' || ch === '\t' || ch === '\r') { i++; continue; }
    if (ch === '-' && src[i + 1] === '-') {
      const m = /^--\[(=*)\[/.exec(src.slice(i, i + 40));
      if (m) skipLong(i + m[0].length, m[1], 'Commentaire long');
      else while (i < n && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '[') {
      const m = /^\[(=*)\[/.exec(src.slice(i, i + 40));
      if (m) { skipLong(i + m[0].length, m[1], 'Chaîne longue'); continue; }
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < n && src[j] !== ch && src[j] !== '\n') {
        if (src[j] === '\\') { if (src[j + 1] === '\n') { line++; ls = j + 2; } j++; }
        j++;
      }
      if (j >= n || src[j] === '\n') { err('Chaîne non fermée', line, Math.max(0, i - ls), j - i); i = j; } else i = j + 1;
      prev = 'v';
      continue;
    }
    if (luau && ch === '`') { // chaîne interpolée Luau : `texte {expression}`
      let j = i + 1;
      while (j < n && src[j] !== '`') {
        if (src[j] === '\\') j++;
        else if (src[j] === '\n') { line++; ls = j + 1; }
        j++;
      }
      if (j >= n) err('Chaîne interpolée non fermée', line, Math.max(0, i - ls), 1);
      i = j + 1; prev = 'v';
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < n && /\w/.test(src[j])) j++;
      const w = src.slice(i, j), c = i - ls;
      switch (w) {
        case 'if':
          if (luau && EXPR_PREV.has(prev)) break; // « if a then b else c » en expression : pas de « end »
          st.push({ k: w, l: line, c }); break;
        case 'function': case 'do': case 'repeat': st.push({ k: w, l: line, c }); break;
        case 'end': {
          const t = st[st.length - 1];
          if (!t) err('« end » sans bloc ouvert', line, c, 3);
          else if (isBracket(t.k)) err(`« ${t.k} » ouvert ligne ${t.l} n’est pas fermé avant « end »`, line, c, 3);
          else { st.pop(); if (t.k === 'repeat') err(`« repeat » (ligne ${t.l}) doit se terminer par « until »`, line, c, 3); }
          break;
        }
        case 'until': {
          const t = st[st.length - 1];
          if (t && t.k === 'repeat') st.pop(); else err('« until » sans « repeat » correspondant', line, c, 5);
          break;
        }
        case 'else': case 'elseif': {
          const t = st[st.length - 1];
          if ((!t || t.k !== 'if') && !luau) err(`« ${w} » en dehors d’un « if »`, line, c, w.length);
          break;
        }
        case 'goto':
          if (version === '5.1') err('« goto » n’existe pas en Lua 5.1', line, c, 4);
          else if (luau) err('« goto » n’existe pas en Luau : utilise « continue » ou « break »', line, c, 4);
          break;
      }
      i = j; prev = w; continue;
    }
    if (/[0-9]/.test(ch)) { let j = i + 1; while (j < n && /[\w.]/.test(src[j])) j++; i = j; prev = 'v'; continue; }
    if (ch === ':' && src[i + 1] === ':') {
      const m = /^::\s*[A-Za-z_]\w*\s*::/.exec(src.slice(i, i + 80)); // étiquette ::nom:: consommée d'un bloc
      if (version === '5.1') err('Les étiquettes « :: » n’existent pas en Lua 5.1', line, i - ls, m ? m[0].length : 2);
      else if (luau && m) err('Les étiquettes « :: » n’existent pas en Luau', line, i - ls, m[0].length);
      i += m ? m[0].length : 2; prev = ':'; continue;
    }
    if (isBracket(ch)) st.push({ k: ch, l: line, c: i - ls });
    else if (')]}'.includes(ch)) {
      const open = '([{'[')]}'.indexOf(ch)];
      const t = st[st.length - 1];
      if (t && t.k === open) st.pop();
      else err(t ? `« ${ch} » inattendu : « ${t.k} » (ligne ${t.l}) n’est pas fermé` : `« ${ch} » sans « ${open} » correspondant`, line, i - ls);
    }
    prev = ch;
    i++;
  }
  for (const t of st) {
    err(isBracket(t.k) ? `« ${t.k} » ouvert ligne ${t.l} jamais fermé` : `Bloc « ${t.k} » ouvert ligne ${t.l} : « ${t.k === 'repeat' ? 'until' : 'end'} » manquant`, t.l, t.c, t.k.length);
  }
  return out.sort((a, b) => a.line - b.line || a.col - b.col);
}
