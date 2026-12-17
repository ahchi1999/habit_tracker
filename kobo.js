/* 習慣手帳：劃線檔解析器
   Kobo 官網「匯出附註」的實際版面沒有公開說明，所以這裡寫得很寬鬆：
   - Markdown：第一個標題當書名；引用區塊（>）、清單項目或段落當劃線；
     「筆記／Note」開頭的行、或引用裡再一層引用（> >）、[!note] 當筆記；
     第二層以下的標題當章節。
   - TXT：空行分段，每段一句；整份都沒有空行時改成一行一句。
   - HTML：先轉成有標題、引用的文字，再照 Markdown 規則解析。
   解析完一定會給使用者預覽、可勾選與修改，所以猜錯也不會直接存進去。 */
(function (root) {
  const NOTE_RE = /^\s*(?:[-*]\s*)?(?:\*\*|__)?\s*(?:my\s+)?(?:note|notes|annotation|comment|筆記|註記|附註|備註|我的筆記|心得)\s*(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*/i;
  const CHAPTER_RE = /^\s*(?:\*\*|__)?\s*(?:chapter|章節|章|section)\s*(?:\*\*|__)?\s*[:：]\s*/i;
  const AUTHOR_RE = /^\s*(?:\*\*|__|\*|_)?\s*(?:by|author|authors|作者|著)\s*(?:\*\*|__|\*|_)?(?:\s*[:：]\s*|\s+)(.+?)\s*(?:\*\*|__|\*|_)?\s*$/i;
  const META_RE = [
    /^\s*(?:\*|_)?\s*(?:exported|export(?:ed)? on|generated|匯出(?:於|時間|日期)?|產生於)\b/i,
    /^\s*(?:\*|_)?\s*(?:highlighted|highlight(?:ed)? on|created|added|annotated|date|日期|劃線於|畫線於|標註於|建立於)\s*(?:on)?\s*[:：]?\s*.*\d/i,
    /^\s*(?:page|location|loc\.?|position|頁|第\s*\d+\s*頁|位置)\s*[:：]?\s*[\d\s,.\-–]+%?\s*$/i,
    /^\s*\(?\s*(?:page|p\.|location|loc\.?)\s*\d+[\d\s,.\-–]*\)?\s*$/i,
    /^\s*\d{4}[-/.年]\s*\d{1,2}[-/.月]\s*\d{1,2}日?(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?\s*(?:[AP]M)?\s*$/i,
    /^\s*\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}(?:\s+\d{1,2}:\d{2}.*)?\s*$/,
    /^\s*\d{1,3}(?:\.\d+)?\s*%\s*$/,
    /^\s*(?:[-*_]\s*){3,}$/,
    /^\s*(?:highlights?|notes?|annotations?|劃線|畫線|標註|附註|筆記)\s*(?:and|&|與|和)?\s*(?:highlights?|notes?|annotations?|劃線|筆記)?\s*[:：]?\s*(?:\(\d+\))?\s*$/i
  ];
  const TITLE_PREFIX = /^\s*(?:(?:annotations?|highlights?|notes?|my notes|kobo\s+(?:annotations?|highlights?|notes?))\s*(?:and\s+(?:highlights?|notes?))?\s*(?:[-–—:：|]\s*|\s+(?:from|for|of)\s+)|(?:標註|附註|劃線|畫線|筆記)\s*[-–—:：|]\s*)/i;

  const clean = s => String(s || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
  const stripMd = s => clean(String(s || '')
    .replace(/^\s*\[!(?:quote|note|highlight|cite|tip|info|abstract)\][-+]?\s*/i, '')
    .replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1')
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, '$1$2').replace(/(^|[^\w_])_(?!\s)(.+?)_(?!\w)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^["“「『]\s*(.+?)\s*["”」』]$/s, '$1'));
  const CJK = /[\u3000-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/;
  // 換行折開的一句接回來：中文直接接，英文中間補空白
  const smartJoin = arr => arr.map(clean).filter(Boolean).reduce((a, b) => !a ? b : (CJK.test(a.slice(-1)) && CJK.test(b[0]) ? a + b : a + ' ' + b), '');
  const isMeta = s => META_RE.some(r => r.test(s));
  const tidyTitle = s => { let t = stripMd(s).replace(TITLE_PREFIX, ''); t = t.replace(/\s*[-–—|]\s*(?:annotations?|highlights?|notes?|標註|附註|劃線|筆記)\s*$/i, ''); return clean(t.replace(/^["“「『《]|["”」』》]$/g, '')); };

  /* HTML → 帶標記的文字 */
  function htmlToText(html) {
    let doc = null;
    if (typeof DOMParser !== 'undefined') { try { doc = new DOMParser().parseFromString(html, 'text/html'); } catch (e) {} }
    if (!doc) { // node 測試用：粗略轉換
      return String(html)
        .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
        .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n').replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n').replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, '\n### $1\n')
        .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (m, x) => '\n' + x.replace(/<[^>]+>/g, '\n').split('\n').map(l => l.trim()).filter(Boolean).map(l => '> ' + l).join('\n') + '\n')
        .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|section|article)>/gi, '\n\n').replace(/<li[^>]*>/gi, '- ')
        .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    }
    const out = [];
    const walk = (el, quote) => {
      for (const n of el.childNodes) {
        if (n.nodeType === 3) { const t = clean(n.textContent); if (t) out.push((quote ? '> ' : '') + t); continue; }
        if (n.nodeType !== 1) continue;
        const tag = n.tagName.toLowerCase();
        if (['script', 'style', 'head', 'noscript'].includes(tag)) continue;
        if (/^h[1-6]$/.test(tag)) { out.push('', '#'.repeat(Math.min(+tag[1], 3)) + ' ' + clean(n.textContent), ''); continue; }
        if (tag === 'blockquote') { out.push(''); walk(n, true); out.push(''); continue; }
        if (tag === 'br') { out.push(''); continue; }
        const block = /^(p|div|li|tr|section|article|dd|dt|ul|ol|table|tbody|td)$/.test(tag);
        if (block) out.push('');
        if (tag === 'li' || tag === 'p' || tag === 'dd' || tag === 'td') {
          // 一個段落當一行，保留裡面的換行
          const hasBlock = n.querySelector && n.querySelector('p,div,blockquote,ul,ol,h1,h2,h3,h4,h5,h6,table');
          if (!hasBlock) { const t = clean(n.innerText || n.textContent); if (t) out.push((quote ? '> ' : tag === 'li' ? '- ' : '') + t); out.push(''); continue; }
        }
        walk(n, quote);
        if (block) out.push('');
      }
    };
    walk(doc.body || doc.documentElement, false);
    return out.join('\n');
  }

  function parse(raw, fileName) {
    let text = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const looksHtml = /\.html?$/i.test(fileName || '') || /^\s*<(!doctype|html|body|div|p|h1|table)/i.test(text);
    if (looksHtml) text = htmlToText(text);
    const lines = text.split('\n');
    const res = { title: '', author: '', items: [] };
    const fileTitle = fileName ? tidyTitle(String(fileName).replace(/\.[a-z0-9]+$/i, '').replace(/[_]+/g, ' ')) : '';

    // 1. 書名、作者
    let start = 0;
    const firstH = lines.findIndex(l => /^\s*#\s+\S/.test(l));
    const hasMd = firstH > -1 || lines.some(l => /^\s*>/.test(l));
    if (firstH > -1 && lines.slice(0, firstH).every(l => !clean(l) || isMeta(clean(l)) || AUTHOR_RE.test(l))) {
      res.title = tidyTitle(lines[firstH].replace(/^\s*#+\s*/, '')); start = firstH + 1;
    } else if (!hasMd) {
      // TXT：第一行若很短而且後面接空行，當書名
      const i = lines.findIndex(l => clean(l));
      if (i > -1 && clean(lines[i]).length <= 60 && !clean(lines[i + 1] || '') && !/[。！？.!?」”]$/.test(clean(lines[i]))) { res.title = tidyTitle(lines[i]); start = i + 1; }
    }
    for (let i = Math.max(0, start - 1); i < Math.min(lines.length, start + 6); i++) {
      const l = lines[i]; if (!l) continue;
      const m = l.replace(/^\s*#+\s*/, '').match(AUTHOR_RE);
      if (m && m[1] && m[1].length < 80) { res.author = stripMd(m[1]); lines[i] = ''; break; }
    }
    if (!res.title) res.title = fileTitle;

    // 2. 切成區塊
    let chapter = '', cur = null; const items = [];
    const push = () => { if (cur) { cur.text = smartJoin(cur.text); cur.note = clean(cur.note.join('\n')); if (cur.text) items.push(cur); } cur = null; };
    const addNote = t => { if (!t) return; if (!cur && items.length) { const last = items[items.length - 1]; last.note = clean((last.note ? last.note + '\n' : '') + t); return; } if (cur) cur.note.push(t); };
    const anyQuote = lines.some(l => /^\s*>/.test(l));
    let mode = null; // 'quote' | 'para' | 'list'
    let inNote = false;
    for (let i = start; i < lines.length; i++) {
      const rawL = lines[i]; const l = rawL.replace(/\s+$/, '');
      if (!clean(l)) {
        if (mode !== 'quote') inNote = false;
        if (mode === 'para' || mode === 'list') { push(); mode = null; inNote = false; }
        else if (mode === 'quote') { /* 引用區塊中間的空行先保留，下一行不是 > 才結束 */ const nx = lines.slice(i + 1).find(x => clean(x)); if (!nx || !/^\s*>/.test(nx)) { push(); mode = null; inNote = false; } else if (/^\s*>\s*(?:\[!quote\]|[^>])/.test(nx) && !/^\s*>\s*>/.test(nx) && !NOTE_RE.test(nx.replace(/^\s*>\s*/, ''))) { push(); mode = null; inNote = false; } }
        continue;
      }
      const h = l.match(/^\s*(#{1,6})\s+(.*)$/);
      if (h) { push(); mode = null; inNote = false; const t = stripMd(h[2]); if (h[1].length === 1 && !res.title) res.title = tidyTitle(t); else if (!isMeta(t)) chapter = t; continue; }
      const q = l.match(/^\s*((?:>\s*)+)(.*)$/);
      if (q) {
        const depth = (q[1].match(/>/g) || []).length; let body = q[2];
        const callout = body.match(/^\s*\[!(\w+)\][-+]?\s*(.*)$/);
        if (callout) {
          const kind = callout[1].toLowerCase();
          if (kind === 'note' || kind === 'comment') { if (mode !== 'quote') { mode = 'quote'; } inNote = true; if (clean(callout[2])) addNote(stripMd(callout[2])); continue; }
          push(); mode = 'quote'; inNote = false; cur = { text: [], note: [], chapter };
          if (clean(callout[2])) { const t = stripMd(callout[2]); if (t.length <= 40 && !/[。！？.!?]$/.test(t)) cur.chapter = t; else cur.text.push(t); }
          continue;
        }
        if (depth >= 2 || (inNote && mode === 'quote')) { if (!cur && mode !== 'quote') { mode = 'quote'; } const t = stripMd(body); if (t && !isMeta(t)) addNote(t.replace(NOTE_RE, '')); inNote = inNote || depth >= 2; continue; }
        const t = stripMd(body);
        if (NOTE_RE.test(t)) { inNote = true; addNote(stripMd(t.replace(NOTE_RE, ''))); continue; }
        if (isMeta(t)) continue;
        if (CHAPTER_RE.test(t)) { if (!cur) cur = { text: [], note: [], chapter }; cur.chapter = stripMd(t.replace(CHAPTER_RE, '')); continue; }
        if (mode !== 'quote' || !cur) { push(); mode = 'quote'; cur = { text: [], note: [], chapter }; }
        cur.text.push(t); continue;
      }
      // 不是引用的行
      const t0 = clean(l);
      if (NOTE_RE.test(t0)) { inNote = true; addNote(stripMd(t0.replace(NOTE_RE, ''))); continue; } // 筆記屬於目前這段或上一句
      if (CHAPTER_RE.test(t0)) { push(); mode = null; chapter = stripMd(t0.replace(CHAPTER_RE, '')); continue; }
      if (isMeta(t0)) continue;
      const li = l.match(/^\s*(?:[-*+•·]|\d+[.)、])\s+(.*)$/);
      if (anyQuote) {
        // 有引用區塊的檔案：引用外的文字多半是筆記
        if (mode === 'quote' || (items.length && !cur)) { if (mode === 'quote' && cur) { cur.note.push(stripMd(li ? li[1] : t0)); } else addNote(stripMd(li ? li[1] : t0)); continue; }
        continue;
      }
      if (li) { push(); mode = 'list'; cur = { text: [stripMd(li[1])], note: [], chapter }; inNote = false; continue; }
      if (mode === 'list' && cur) { if (inNote) cur.note.push(stripMd(t0)); else cur.text.push(stripMd(t0)); continue; }
      if (mode !== 'para' || !cur) { push(); mode = 'para'; inNote = false; cur = { text: [], note: [], chapter }; }
      if (inNote) cur.note.push(stripMd(t0)); else cur.text.push(stripMd(t0));
    }
    push();

    // 3. 整份都沒有空行的純文字：改成一行一句
    let list = items;
    if (!hasMd && list.length === 1 && list[0].text.includes('\n')) {
      const ls = list[0].text.split('\n').map(clean).filter(Boolean);
      if (ls.length >= 3) list = ls.map(text => ({ text, note: '', chapter: list[0].chapter }));
    }
    // 4. 去掉重複、太短、看起來像書名的
    const seen = new Set();
    res.items = list.filter(x => {
      const k = x.text.replace(/\s+/g, ''); if (k.length < 2 || seen.has(k)) return false;
      if (res.title && k === res.title.replace(/\s+/g, '')) return false;
      if (res.author && k === res.author.replace(/\s+/g, '')) return false;
      seen.add(k); return true;
    }).map(x => ({ text: x.text, note: x.note || '', chapter: clean(x.chapter || '') }));
    return res;
  }
  const api = { parse, htmlToText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KoboParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
