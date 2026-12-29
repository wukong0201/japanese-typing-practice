'use strict';
/*
 * Japanese Typing Practice / 日语打字练习 — standalone static edition.
 * No server, no account, no network calls. All state lives in localStorage.
 *
 * Typing rules (kept from the original personal version):
 *   ん -> nn (single n also accepted), っ -> doubled consonant,
 *   を -> wo (o also accepted), 。 -> . , 、 -> ,
 *   particle は -> wa (ha also accepted), particle へ -> e (he also accepted),
 *   こんにちは / こんばんは -> konnichiwa / konbanwa.
 * Errors are counted only on the transition into an error state.
 * In Japanese-keyboard (IME) mode the original text, the all-kana reading,
 * and hiragana in place of katakana are all accepted; input is not judged
 * while the IME is composing.
 */

/* ---------------- kana / romaji core (pure, unit-tested) ---------------- */

var ROMAJI = {
  'あ':['a'],'い':['i'],'う':['u'],'え':['e'],'お':['o'],
  'か':['ka'],'き':['ki'],'く':['ku'],'け':['ke'],'こ':['ko'],
  'さ':['sa'],'し':['shi','si'],'す':['su'],'せ':['se'],'そ':['so'],
  'た':['ta'],'ち':['chi','ti'],'つ':['tsu','tu'],'て':['te'],'と':['to'],
  'な':['na'],'に':['ni'],'ぬ':['nu'],'ね':['ne'],'の':['no'],
  'は':['ha'],'ひ':['hi'],'ふ':['fu','hu'],'へ':['he'],'ほ':['ho'],
  'ま':['ma'],'み':['mi'],'む':['mu'],'め':['me'],'も':['mo'],
  'や':['ya'],'ゆ':['yu'],'よ':['yo'],
  'ら':['ra'],'り':['ri'],'る':['ru'],'れ':['re'],'ろ':['ro'],
  'わ':['wa'],'を':['wo','o'],'ん':['nn','n'],
  'が':['ga'],'ぎ':['gi'],'ぐ':['gu'],'げ':['ge'],'ご':['go'],
  'ざ':['za'],'じ':['ji','zi'],'ず':['zu'],'ぜ':['ze'],'ぞ':['zo'],
  'だ':['da'],'ぢ':['ji','di'],'づ':['zu','du'],'で':['de'],'ど':['do'],
  'ば':['ba'],'び':['bi'],'ぶ':['bu'],'べ':['be'],'ぼ':['bo'],
  'ぱ':['pa'],'ぴ':['pi'],'ぷ':['pu'],'ぺ':['pe'],'ぽ':['po'],
  'ぁ':['a'],'ぃ':['i'],'ぅ':['u'],'ぇ':['e'],'ぉ':['o'],'ゎ':['wa'],
  'きゃ':['kya'],'きゅ':['kyu'],'きょ':['kyo'],
  'しゃ':['sha','sya'],'しゅ':['shu','syu'],'しょ':['sho','syo'],
  'ちゃ':['cha','tya','cya'],'ちゅ':['chu','tyu','cyu'],'ちょ':['cho','tyo','cyo'],
  'にゃ':['nya'],'にゅ':['nyu'],'にょ':['nyo'],
  'ひゃ':['hya'],'ひゅ':['hyu'],'ひょ':['hyo'],
  'みゃ':['mya'],'みゅ':['myu'],'みょ':['myo'],
  'りゃ':['rya'],'りゅ':['ryu'],'りょ':['ryo'],
  'ぎゃ':['gya'],'ぎゅ':['gyu'],'ぎょ':['gyo'],
  'じゃ':['ja','jya','zya'],'じゅ':['ju','jyu','zyu'],'じょ':['jo','jyo','zyo'],
  'ぢゃ':['ja','dya'],'ぢゅ':['ju','dyu'],'ぢょ':['jo','dyo'],
  'びゃ':['bya'],'びゅ':['byu'],'びょ':['byo'],
  'ぴゃ':['pya'],'ぴゅ':['pyu'],'ぴょ':['pyo'],
  'ふぁ':['fa'],'ふぃ':['fi'],'ふぇ':['fe'],'ふぉ':['fo'],
  'うぃ':['wi'],'うぇ':['we'],'うぉ':['wo'],
  'ゔ':['vu'],
  '。':['.'],'、':[','],'？':['?'],'！':['!'],'?':['?'],'!':['!'],
  '「':[''],'」':[''],'『':[''],'』':[''],'（':[''],'）':[''],'・':['']
};

function katakanaToHiragana(str) {
  return String(str || '').replace(/[\u30a1-\u30f6]/g, function (ch) {
    return String.fromCharCode(ch.charCodeAt(0) - 0x60);
  });
}

function isKatakanaWord(str) { return /^[\u30a0-\u30ff]+$/.test(str || ''); }
function hasKanji(str) { return /[\u4e00-\u9fff]/.test(str || ''); }

/* Split a kana reading into mora tokens: [{kana, options:[canonical, ...]}] */
function tokenizeReading(reading, opts) {
  opts = opts || {};
  var s = katakanaToHiragana(String(reading || ''));
  var tokens = [];
  var i = 0;
  var lastVowel = '';
  while (i < s.length) {
    var ch = s[i];
    if (ch === ' ' || ch === '　') { i++; continue; }
    if (ch === 'ー') {
      var longOpts = ['-'];
      if (lastVowel) longOpts.push(lastVowel);
      tokens.push({ kana: 'ー', options: longOpts });
      i++; continue;
    }
    if (ch === 'っ' && i + 1 < s.length) {
      var next2 = s.slice(i + 1, i + 3);
      var next1 = s[i + 1];
      var base = ROMAJI[next2] ? next2 : next1;
      var baseOpts = ROMAJI[base];
      if (baseOpts) {
        var doubled = baseOpts.map(function (o) {
          // っち -> tchi / cchi style: double the first consonant letter,
          // with the common 'tch' spelling also accepted for ち-row.
          return o[0] + o;
        });
        if (base === 'ち' || base === 'ちゃ' || base === 'ちゅ' || base === 'ちょ') {
          doubled.push('t' + baseOpts[0]);
        }
        tokens.push({ kana: 'っ' + base, options: doubled });
        lastVowel = baseOpts[0].slice(-1);
        i += 1 + base.length;
        continue;
      }
      tokens.push({ kana: 'っ', options: [''] });
      i++; continue;
    }
    var two = s.slice(i, i + 2);
    var kana = ROMAJI[two] ? two : ch;
    var options = ROMAJI[kana] ? ROMAJI[kana].slice() : [kana];
    // Particle readings, only when the caller knows this kana is a particle.
    if (opts.particleWa && kana === 'は') options = ['wa', 'ha'];
    if (opts.particleE && kana === 'へ') options = ['e', 'he'];
    tokens.push({ kana: kana, options: options });
    if (options[0]) lastVowel = options[0].slice(-1);
    i += kana.length;
  }
  return tokens;
}

/* Tokens for a whole sentence, honouring word boundaries for particles. */
function sentenceTokens(sentence) {
  var words = (sentence && sentence.words && sentence.words.length)
    ? sentence.words
    : [{ t: sentence.text, r: sentence.reading || sentence.text }];
  var tokens = [];
  words.forEach(function (w) {
    var reading = w.r || w.t;
    if (w.t === 'は' && reading === 'は') {
      tokens.push({ kana: 'は', options: ['wa', 'ha'] });
    } else if (w.t === 'へ' && reading === 'へ') {
      tokens.push({ kana: 'へ', options: ['e', 'he'] });
    } else if ((w.t === 'こんにちは' || w.t === 'こんばんは') && /は$/.test(reading)) {
      tokens = tokens.concat(tokenizeReading(reading.slice(0, -1)));
      tokens.push({ kana: 'は', options: ['wa', 'ha'] });
    } else {
      tokens = tokens.concat(tokenizeReading(reading));
    }
  });
  return tokens;
}

function wordRomaji(word) {
  var fake = { text: word.t, reading: word.r || word.t, words: [word] };
  return sentenceTokens(fake).map(function (t) { return t.options[0]; }).join('');
}

/*
 * Judge romaji input against tokens.
 * Returns {valid, complete, matchedTokens, totalTokens}.
 * valid = input is a prefix of some accepted spelling.
 */
function matchRomaji(tokens, rawInput) {
  var input = String(rawInput || '').toLowerCase().replace(/\s+/g, '');
  var total = tokens.length;
  if (!input) return { valid: true, complete: false, matchedTokens: 0, totalTokens: total };
  var best = -1; // max tokens fully consumed on a valid path
  var complete = false;
  var memo = {};
  function walk(ti, pos) {
    var key = ti + ':' + pos;
    if (memo[key]) return;
    memo[key] = true;
    if (pos === input.length) {
      if (ti > best) best = ti;
      if (ti === total) complete = true;
      return;
    }
    if (ti >= total) return;
    var rest = input.slice(pos);
    tokens[ti].options.forEach(function (opt) {
      if (opt === '') { walk(ti + 1, pos); return; }
      if (rest.indexOf(opt) === 0) walk(ti + 1, pos + opt.length);
      else if (opt.indexOf(rest) === 0) { if (ti > best) best = ti; }
    });
  }
  walk(0, 0);
  // A trailing empty-option token (e.g. closing bracket) should not block completion.
  if (!complete && best >= 0) {
    var tail = tokens.slice(best);
    if (tail.length && tail.every(function (t) { return t.options.indexOf('') !== -1; })) {
      // Only complete if the input actually consumed everything before the tail;
      // walk() already guarantees best was reached with pos === input.length
      // or as a partial token, so re-check by exact consumption:
      complete = consumesExactly(tokens, input);
    }
  }
  return {
    valid: best >= 0,
    complete: complete,
    matchedTokens: Math.max(best, 0),
    totalTokens: total
  };
}

function consumesExactly(tokens, input) {
  var memo = {};
  function walk(ti, pos) {
    if (ti === tokens.length) return pos === input.length;
    var key = ti + ':' + pos;
    if (key in memo) return memo[key];
    var ok = tokens[ti].options.some(function (opt) {
      return input.slice(pos, pos + opt.length) === opt && walk(ti + 1, pos + opt.length);
    });
    memo[key] = ok;
    return ok;
  }
  return walk(0, 0);
}

/* Accepted spellings in Japanese-keyboard (IME) mode. */
function imeVariants(sentence) {
  var set = {};
  [sentence.text, sentence.reading, katakanaToHiragana(sentence.text)].forEach(function (v) {
    if (v) set[v] = true;
  });
  return Object.keys(set);
}

function normalizeImeInput(str) {
  return String(str || '').replace(/\s+/g, '')
    .replace(/\./g, '。').replace(/,/g, '、')
    .replace(/\?/g, '？').replace(/!/g, '！');
}

function matchIme(sentence, rawInput) {
  var input = normalizeImeInput(rawInput);
  var variants = imeVariants(sentence);
  if (!input) return { valid: true, complete: false, progress: 0 };
  var valid = false, complete = false, progress = 0;
  variants.forEach(function (v) {
    if (v.indexOf(input) === 0) {
      valid = true;
      progress = Math.max(progress, input.length / v.length);
      if (v === input) complete = true;
    }
  });
  return { valid: valid, complete: complete, progress: progress };
}

/* ---------------- import parsing (pure, unit-tested) ---------------- */

function parseWordsField(field) {
  if (Array.isArray(field)) {
    return field.map(function (w) {
      if (typeof w === 'string') return { t: w, r: katakanaToHiragana(w) };
      return { t: String(w.t || w.text || ''), r: String(w.r || w.reading || w.t || w.text || '') };
    }).filter(function (w) { return w.t; });
  }
  if (typeof field !== 'string' || !field.trim()) return null;
  return field.split('|').map(function (part) {
    var idx = part.indexOf(':');
    if (idx === -1) idx = part.indexOf('：');
    if (idx === -1) return { t: part.trim(), r: katakanaToHiragana(part.trim()) };
    return { t: part.slice(0, idx).trim(), r: part.slice(idx + 1).trim() };
  }).filter(function (w) { return w.t; });
}

function normalizeSentence(row) {
  if (!row || typeof row !== 'object') return null;
  var text = String(row.text || row.sentence || row['日语'] || row['原文'] || '').trim();
  if (!text) return null;
  var words = parseWordsField(row.words);
  var reading = String(row.reading || row.kana || row['读音'] || row['假名'] || '').trim();
  if (!reading && words && words.length) reading = words.map(function (w) { return w.r; }).join('');
  if (!reading) reading = katakanaToHiragana(text);
  if (!words || !words.length) words = [{ t: text, r: reading }];
  return {
    category: String(row.category || row.group || row['分类'] || row['场景'] || '未分类').trim() || '未分类',
    text: text,
    reading: reading,
    translation: String(row.translation || row.zh || row['中文'] || row['翻译'] || row['释义'] || '').trim(),
    words: words
  };
}

/* Minimal RFC-4180-style CSV parser (quotes, commas, newlines in fields). */
function parseCsv(text) {
  var rows = [], row = [], field = '', inQuotes = false;
  var s = String(text || '').replace(/^\uFEFF/, '');
  for (var i = 0; i < s.length; i++) {
    var ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some(function (c) { return c.trim() !== ''; })) rows.push(row);
  if (!rows.length) return [];
  var header = rows[0].map(function (h) { return h.trim(); });
  var known = ['category', 'text', 'reading', 'translation', 'words', '分类', '场景', '原文', '日语', '读音', '假名', '中文', '翻译', '释义'];
  var hasHeader = header.some(function (h) { return known.indexOf(h) !== -1; });
  var cols = hasHeader ? header : ['category', 'text', 'reading', 'translation', 'words'];
  var body = hasHeader ? rows.slice(1) : rows;
  return body.map(function (cells) {
    var obj = {};
    cols.forEach(function (col, idx) { obj[col] = (cells[idx] || '').trim(); });
    return obj;
  });
}

function parseImport(text, filename) {
  var trimmed = String(text || '').trim();
  if (!trimmed) return { sentences: [], skipped: 0, error: 'empty' };
  var rows;
  var looksJson = trimmed[0] === '[' || trimmed[0] === '{' || /\.json$/i.test(filename || '');
  try {
    if (looksJson) {
      var data = JSON.parse(trimmed);
      rows = Array.isArray(data) ? data : (data.sentences || []);
    } else {
      rows = parseCsv(trimmed);
    }
  } catch (e) {
    return { sentences: [], skipped: 0, error: String(e && e.message || e) };
  }
  var sentences = [], skipped = 0;
  rows.forEach(function (r) {
    var n = normalizeSentence(r);
    if (n) sentences.push(n); else skipped++;
  });
  return { sentences: sentences, skipped: skipped, error: null };
}

function sentenceKey(s) { return s.text + '\n' + (s.reading || ''); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    katakanaToHiragana: katakanaToHiragana,
    tokenizeReading: tokenizeReading,
    sentenceTokens: sentenceTokens,
    wordRomaji: wordRomaji,
    matchRomaji: matchRomaji,
    matchIme: matchIme,
    imeVariants: imeVariants,
    parseCsv: parseCsv,
    parseImport: parseImport,
    normalizeSentence: normalizeSentence,
    sentenceKey: sentenceKey
  };
}

/* ---------------- browser UI ---------------- */

if (typeof document !== 'undefined') {
  (function () {
    var LS = {
      marks: 'jtp.marks.v1',
      records: 'jtp.records.v1',
      imported: 'jtp.imported.v1',
      settings: 'jtp.settings.v1',
      stats: 'jtp.stats.v1'
    };
    function load(key, fallback) {
      try {
        var raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    }
    function save(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full/blocked: keep practising in-memory */ }
    }

    var sample = (typeof SAMPLE_SENTENCES !== 'undefined') ? SAMPLE_SENTENCES : [];
    var imported = load(LS.imported, []);
    var marks = load(LS.marks, []);            // array of sentenceKey
    var records = load(LS.records, {});        // key -> {attempts, completions, lastErrors, bestErrors, firstTry}
    var stats = load(LS.stats, { completed: 0, firstTry: 0, errors: 0, correctChars: 0 });
    var settings = Object.assign({
      mode: 'typing',          // typing | reading
      keyboard: 'romaji',      // romaji | ime
      hideFurigana: false,
      hideRomaji: false,
      hideKatakana: false,
      category: '全部',
      markedOnly: false
    }, load(LS.settings, {}));

    var all = sample.concat(imported);
    var view = [];       // filtered sentences
    var index = 0;
    var run = null;      // current attempt state

    var $ = function (id) { return document.getElementById(id); };
    var els = {};
    ['sentence', 'translation', 'input', 'status', 'progressBar', 'progressText',
     'errorCount', 'recordLine', 'navSquares', 'markBtn', 'categorySelect',
     'countLabel', 'statsLine', 'importDialog', 'importText', 'importFile',
     'importResult', 'errorLog', 'typingControls', 'ruleHints'
    ].forEach(function (id) { els[id] = $(id); });

    function current() { return view[index] || null; }
    function isMarked(s) { return marks.indexOf(sentenceKey(s)) !== -1; }

    function rebuildView(keepKey) {
      var prevKey = keepKey || (current() && sentenceKey(current()));
      view = all.filter(function (s) {
        if (settings.category !== '全部' && s.category !== settings.category) return false;
        if (settings.markedOnly && !isMarked(s)) return false;
        return true;
      });
      index = 0;
      if (prevKey) {
        var found = view.findIndex(function (s) { return sentenceKey(s) === prevKey; });
        if (found !== -1) index = found;
      }
      buildCategoryOptions();
    }

    function buildCategoryOptions() {
      var cats = ['全部'];
      all.forEach(function (s) { if (cats.indexOf(s.category) === -1) cats.push(s.category); });
      if (cats.indexOf(settings.category) === -1) settings.category = '全部';
      els.categorySelect.innerHTML = '';
      cats.forEach(function (c) {
        var opt = document.createElement('option');
        opt.value = c; opt.textContent = c;
        if (c === settings.category) opt.selected = true;
        els.categorySelect.appendChild(opt);
      });
    }

    function newRun() {
      run = { errors: 0, wasError: false, completed: false, recorded: false, log: [], lastProgressChars: 0 };
      els.input.value = '';
      els.errorLog.textContent = '';
    }

    function renderSentence() {
      var s = current();
      els.sentence.innerHTML = '';
      if (!s) {
        els.sentence.textContent = settings.markedOnly
          ? '还没有标记「记」的句子。点右上角「记」标记当前句。'
          : '暂无句子，请导入句库。';
        els.translation.textContent = '';
        return;
      }
      s.words.forEach(function (w) {
        var block = document.createElement('span');
        block.className = 'word';
        var reading = document.createElement('span');
        reading.className = 'reading';
        var showReading = '';
        if (hasKanji(w.t) && w.r && w.r !== w.t) {
          if (!settings.hideFurigana) showReading = w.r;
        } else if (isKatakanaWord(w.t) && w.r && w.r !== w.t) {
          if (!settings.hideKatakana) showReading = katakanaToHiragana(w.t);
        }
        reading.textContent = showReading || '\u00a0';
        reading.classList.toggle('placeholder', !showReading);
        var surface = document.createElement('span');
        surface.className = 'surface';
        surface.textContent = w.t;
        var romaji = document.createElement('span');
        romaji.className = 'romaji';
        romaji.textContent = settings.hideRomaji ? '\u00a0' : (wordRomaji(w) || '\u00a0');
        romaji.classList.toggle('placeholder', settings.hideRomaji);
        block.appendChild(reading);
        block.appendChild(surface);
        block.appendChild(romaji);
        els.sentence.appendChild(block);
      });
      els.translation.textContent = s.translation || '';
    }

    function renderNav() {
      els.navSquares.innerHTML = '';
      view.forEach(function (s, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'square'
          + (i === index ? ' current' : '')
          + (isMarked(s) ? ' marked' : '');
        b.title = '第 ' + (i + 1) + ' 句';
        b.setAttribute('aria-label', '第 ' + (i + 1) + ' 句');
        b.addEventListener('click', function () { goTo(i); });
        els.navSquares.appendChild(b);
      });
      var s = current();
      els.markBtn.classList.toggle('on', !!(s && isMarked(s)));
      els.markBtn.disabled = !s;
      els.countLabel.textContent = view.length
        ? (settings.category + ' · 第 ' + (index + 1) + ' / ' + view.length + ' 句 · 句库共 ' + all.length + ' 句')
        : '句库共 ' + all.length + ' 句';
    }

    function renderRecord() {
      var s = current();
      if (!s) { els.recordLine.textContent = ''; return; }
      var r = records[sentenceKey(s)];
      els.recordLine.textContent = r
        ? '本句练习 ' + r.completions + ' 次完成 · 上次错误 ' + r.lastErrors + ' 次'
          + (r.firstTry ? ' · 曾一次打对' : '')
        : '本句尚未完成过';
    }

    function renderStats() {
      var denom = stats.correctChars + stats.errors;
      var acc = denom ? Math.round(stats.correctChars / denom * 100) : 100;
      els.statsLine.textContent =
        '累计完成 ' + stats.completed + ' 句 · 一次打对 ' + stats.firstTry + ' 句'
        + ' · 累计错误 ' + stats.errors + ' 次 · 输入正确率 ' + acc + '%'
        + ' · 已标记「记」 ' + marks.length + ' 句';
    }

    function setProgress(pct, complete) {
      els.progressBar.style.width = pct + '%';
      els.progressBar.classList.toggle('done', !!complete);
      els.progressText.textContent = '本句 ' + pct + '%';
    }

    function renderAll() {
      document.body.classList.toggle('reading', settings.mode === 'reading');
      document.querySelectorAll('[data-mode]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-mode') === settings.mode);
      });
      document.querySelectorAll('[data-keyboard]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-keyboard') === settings.keyboard);
      });
      document.querySelectorAll('[data-toggle]').forEach(function (b) {
        var key = b.getAttribute('data-toggle');
        b.classList.toggle('on', !!settings[key]);
        b.setAttribute('aria-pressed', settings[key] ? 'true' : 'false');
      });
      $('markedOnlyBtn').classList.toggle('on', settings.markedOnly);
      els.input.placeholder = settings.keyboard === 'romaji'
        ? '用英文键盘打罗马字，例如：kyou ha…' : '用日文输入法打假名或汉字…';
      renderSentence();
      renderNav();
      renderRecord();
      renderStats();
      els.errorCount.textContent = '错误 ' + (run ? run.errors : 0) + ' 次';
    }

    function judge() {
      var s = current();
      if (!s || settings.mode !== 'typing') return;
      var value = els.input.value;
      var result, pct, progressChars;
      if (settings.keyboard === 'romaji') {
        var tokens = sentenceTokens(s);
        result = matchRomaji(tokens, value);
        pct = result.complete ? 100
          : Math.floor(result.matchedTokens / Math.max(result.totalTokens, 1) * 100);
        progressChars = result.matchedTokens;
      } else {
        result = matchIme(s, value);
        pct = result.complete ? 100 : Math.floor(result.progress * 100);
        progressChars = Math.round(result.progress * (s.reading || s.text).length);
      }
      if (result.valid && progressChars > run.lastProgressChars) {
        stats.correctChars += progressChars - run.lastProgressChars;
        run.lastProgressChars = progressChars;
        save(LS.stats, stats);
      }
      if (!result.valid && value && !run.wasError) {
        run.errors++;
        stats.errors++;
        run.log.push(value);
        els.errorLog.textContent = '错误记录：' + run.log.join(' / ');
        save(LS.stats, stats);
      }
      run.wasError = !result.valid && !!value;
      run.completed = result.complete;
      els.input.classList.toggle('error', run.wasError);
      els.input.classList.toggle('done', result.complete);
      setProgress(pct, result.complete);
      els.errorCount.textContent = '错误 ' + run.errors + ' 次';
      if (result.complete) {
        els.status.textContent = '完成！按回车或点「下一句」继续';
        if (!run.recorded) {
          run.recorded = true;
          var key = sentenceKey(s);
          var r = records[key] || { attempts: 0, completions: 0, lastErrors: 0, bestErrors: null, firstTry: false };
          r.attempts++;
          r.completions++;
          r.lastErrors = run.errors;
          r.bestErrors = r.bestErrors === null ? run.errors : Math.min(r.bestErrors, run.errors);
          if (run.errors === 0) { r.firstTry = true; stats.firstTry++; }
          records[key] = r;
          stats.completed++;
          save(LS.records, records);
          save(LS.stats, stats);
          renderRecord();
          renderStats();
        }
      } else if (run.wasError) {
        els.status.textContent = '这里打错了，删掉重打这一处';
      } else if (value) {
        els.status.textContent = '继续输入…';
      } else {
        els.status.textContent = settings.keyboard === 'romaji'
          ? '照着罗马字打完整句' : '用日文输入法打完整句（假名也可以）';
      }
    }

    function goTo(i) {
      if (!view.length) return;
      index = ((i % view.length) + view.length) % view.length;
      newRun();
      setProgress(0, false);
      els.input.classList.remove('error', 'done');
      els.status.textContent = '';
      renderAll();
      judge();
      if (settings.mode === 'typing') els.input.focus();
    }

    function toggleMark() {
      var s = current();
      if (!s) return;
      var key = sentenceKey(s);
      var at = marks.indexOf(key);
      if (at === -1) marks.push(key); else marks.splice(at, 1);
      save(LS.marks, marks);
      if (settings.markedOnly) rebuildView(key);
      renderAll();
    }

    /* events */
    var composing = false;
    els.input.addEventListener('compositionstart', function () { composing = true; });
    els.input.addEventListener('compositionend', function () { composing = false; judge(); });
    els.input.addEventListener('input', function (e) {
      if (composing || e.isComposing) return; // do not judge mid-IME-composition
      judge();
    });
    els.input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      if (run && run.completed) goTo(index + 1);
      else els.status.textContent = '还没打完，继续输入';
    });
    document.addEventListener('keydown', function (e) {
      var tag = (document.activeElement && document.activeElement.tagName) || '';
      var inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.key === 'm' || e.key === 'M') && !inField && !els.importDialog.open) toggleMark();
      if (settings.mode === 'reading' && !inField && !els.importDialog.open) {
        if (e.key === 'ArrowRight') goTo(index + 1);
        if (e.key === 'ArrowLeft') goTo(index - 1);
      }
    });

    $('prevBtn').addEventListener('click', function () { goTo(index - 1); });
    $('nextBtn').addEventListener('click', function () { goTo(index + 1); });
    $('randomBtn').addEventListener('click', function () {
      if (view.length > 1) {
        var n = index;
        while (n === index) n = Math.floor(Math.random() * view.length);
        goTo(n);
      }
    });
    $('restartBtn').addEventListener('click', function () { goTo(index); });
    els.markBtn.addEventListener('click', toggleMark);
    $('markedOnlyBtn').addEventListener('click', function () {
      settings.markedOnly = !settings.markedOnly;
      save(LS.settings, settings);
      rebuildView();
      goTo(index);
    });
    els.categorySelect.addEventListener('change', function () {
      settings.category = els.categorySelect.value;
      save(LS.settings, settings);
      rebuildView();
      goTo(0);
    });
    document.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        settings.mode = b.getAttribute('data-mode');
        save(LS.settings, settings);
        renderAll();
        if (settings.mode === 'typing') { judge(); els.input.focus(); }
      });
    });
    document.querySelectorAll('[data-keyboard]').forEach(function (b) {
      b.addEventListener('click', function () {
        settings.keyboard = b.getAttribute('data-keyboard');
        save(LS.settings, settings);
        newRun(); setProgress(0, false);
        els.input.classList.remove('error', 'done');
        renderAll(); judge(); els.input.focus();
      });
    });
    document.querySelectorAll('[data-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-toggle');
        settings[key] = !settings[key];
        save(LS.settings, settings);
        renderAll();
      });
    });

    /* import */
    $('importBtn').addEventListener('click', function () {
      els.importResult.textContent = '';
      if (typeof els.importDialog.showModal === 'function') els.importDialog.showModal();
      else els.importDialog.setAttribute('open', '');
    });
    $('importCloseBtn').addEventListener('click', function () { els.importDialog.close(); });
    els.importFile.addEventListener('change', function () {
      var file = els.importFile.files && els.importFile.files[0];
      if (!file) return;
      file.text().then(function (text) {
        els.importText.value = text;
        els.importText.setAttribute('data-filename', file.name);
      });
    });
    $('importConfirmBtn').addEventListener('click', function () {
      var parsed = parseImport(els.importText.value, els.importText.getAttribute('data-filename') || '');
      if (parsed.error) {
        els.importResult.textContent = '解析失败：' + parsed.error;
        return;
      }
      var existing = {};
      all.forEach(function (s) { existing[sentenceKey(s)] = true; });
      var added = 0, dup = 0;
      parsed.sentences.forEach(function (s) {
        if (existing[sentenceKey(s)]) { dup++; return; }
        existing[sentenceKey(s)] = true;
        imported.push(s);
        added++;
      });
      all = sample.concat(imported);
      save(LS.imported, imported);
      rebuildView();
      els.importResult.textContent =
        '导入完成：新增 ' + added + ' 句，重复跳过 ' + dup + ' 句，无效跳过 '
        + parsed.skipped + ' 行。句库共 ' + all.length + ' 句。';
      renderAll();
    });
    $('resetImportedBtn').addEventListener('click', function () {
      imported = [];
      all = sample.slice();
      save(LS.imported, imported);
      rebuildView();
      els.importResult.textContent = '已清除导入句库，恢复为内置示例 ' + all.length + ' 句。（「记」标记与练习记录保留）';
      goTo(0);
    });

    /* init */
    rebuildView();
    newRun();
    setProgress(0, false);
    renderAll();
    judge();
  })();
}
