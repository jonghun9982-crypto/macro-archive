
(function(){
  var state = { index: [], days: [], order: [], current: null, desc: true, cache: {}, charts: [], lb: 0, zoom: false };
  var $ = function(id){ return document.getElementById(id); };

  function esc(s){
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function inline(s){
    s = esc(s);
    s = s.replace(/\\([*\\])/g, '$1');
    s = s.replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>');
    // 굵게: 안에 (*) 같은 홑별표가 있어도 처리 (예: **보충(*) 재수집:**)
    s = s.replace(/\*\*((?:[^*]|\*(?!\*))+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/^\*([^\s*][^\n*]*?)\*$/, '<em>$1</em>');
    return s;
  }
  function splitRow(line){
    var t = line.trim();
    if (t.charAt(0) === '|') t = t.slice(1);
    if (t.charAt(t.length-1) === '|') t = t.slice(0,-1);
    return t.split('|').map(function(c){ return c.trim(); });
  }
  function isSep(line){ return /^\|?\s*:?-{2,}/.test(line.trim()); }
  function cellHtml(c, numericCol){
    var h = inline(c);
    var m = c.match(/^([+\-−▲▼]?)\s*\$?[\d,.]+%?$/);
    var cls = [];
    if (numericCol || m) cls.push('num');

    // signed percentages inside text, e.g. "NVIDIA +11.75%"
    h = h.replace(/(^|[\s(])\+(\d[\d,.]*%)/g, '$1<span class="up">▲ $2</span>');
    h = h.replace(/(^|[\s(])[\-−](\d[\d,.]*%?)(?![\d])/g, function(m, a, b, off, str){
      // 퍼센트이거나, 칸 전체가 부호 있는 숫자일 때만 하락 표시 (날짜 범위 05:10–05:12 는 제외)
      if (b.indexOf('%') >= 0) return a + '<span class="down">▼ ' + b + '</span>';
      return m;
    });
    return '<td' + (cls.length ? ' class="' + cls.join(' ') + '"' : '') + '>' + h + '</td>';
  }
  function renderTable(rows){
    var head = splitRow(rows[0]);
    var body = rows.slice(isSep(rows[1] || '') ? 2 : 1).map(splitRow);
    var align = [];
    if (isSep(rows[1] || '')) {
      align = splitRow(rows[1]).map(function(a){ return /:$/.test(a) && !/^:/.test(a) ? 'num' : ''; });
    }
    var numeric = head.map(function(h, i){
      if (align[i] === 'num') return true;
      var vals = body.map(function(r){ return r[i] || ''; }).filter(Boolean);
      if (!vals.length) return false;
      var n = vals.filter(function(v){ return /^[+\-−▲▼]?\$?[\d,.]+%?(\s*\(.*\))?$/.test(v) || /^[+\-−]\d/.test(v); }).length;
      return n / vals.length > 0.6;
    });
    var h = '<div class="tablewrap"><table><thead><tr>' + head.map(function(c,i){
      return '<th' + (numeric[i] ? ' class="num"' : '') + '>' + inline(c) + '</th>';
    }).join('') + '</tr></thead><tbody>';
    body.forEach(function(r){
      h += '<tr>' + head.map(function(_, i){ return cellHtml(r[i] || '', numeric[i]); }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function renderMd(md){
    var lines = md.replace(/\r/g,'').split('\n');
    var out = [], i = 0;
    while (i < lines.length){
      var line = lines[i];
      var t = line.trim();
      if (!t){ i++; continue; }
      if (/^\x60\x60\x60/.test(t)){
        var buf = []; i++;
        while (i < lines.length && !/^\x60\x60\x60/.test(lines[i].trim())){ buf.push(lines[i]); i++; }
        i++;
        out.push('<pre>' + esc(buf.join('\n')) + '</pre>');
        continue;
      }
      if (t.charAt(0) === '|'){
        var rows = [];
        while (i < lines.length && lines[i].trim().charAt(0) === '|'){ rows.push(lines[i]); i++; }
        out.push(renderTable(rows));
        continue;
      }
      var hm = t.match(/^(#{1,4})\s+(.*)$/);
      if (hm){ var lv = hm[1].length; out.push('<h' + lv + '>' + inline(hm[2]) + '</h' + lv + '>'); i++; continue; }
      if (/^(-{3,}|\*{3,})$/.test(t)){ out.push('<hr>'); i++; continue; }
      if (/^>/.test(t)){
        var q = [];
        while (i < lines.length && /^>/.test(lines[i].trim())){ q.push(lines[i].trim().replace(/^>\s?/, '')); i++; }
        out.push('<blockquote>' + q.map(inline).join('<br>') + '</blockquote>');
        continue;
      }
      if (/^(\-|\*|\d+\.)\s+/.test(t)){
        var ordered = /^\d+\./.test(t);
        var items = [];
        while (i < lines.length && /^(\-|\*|\d+\.)\s+/.test(lines[i].trim())){
          var item = lines[i].trim().replace(/^(\-|\*|\d+\.)\s+/, '');
          i++;
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && lines[i].trim().charAt(0) !== '|'){
            item += '<br>' + inline(lines[i].trim());
            i++;
          }
          items.push('<li>' + inline(item).replace(/&lt;br&gt;/g, '<br>') + '</li>');
        }
        out.push((ordered ? '<ol>' : '<ul>') + items.join('') + (ordered ? '</ol>' : '</ul>'));
        continue;
      }
      var p = [];
      while (i < lines.length && lines[i].trim() && lines[i].trim().charAt(0) !== '|' && !/^#{1,4}\s/.test(lines[i].trim()) && !/^\x60\x60\x60/.test(lines[i].trim()) && !/^(\-|\*|\d+\.)\s+/.test(lines[i].trim())){
        p.push(lines[i].trim()); i++;
      }
      out.push('<p>' + p.map(inline).join('<br>') + '</p>');
    }
    return signText(out.join('\n'));
  }
  function signText(h){
    // 본문 문장 속 +x% / -x% 에도 상승 ▲ 빨강, 하락 ▼ 파랑 표시 (태그 안은 건드리지 않음)
    return h.split(/(<[^>]+>)/).map(function(part){
      if (part.charAt(0) === '<') return part;
      part = part.replace(/(^|[\s(>·])\+(\d[\d,.]*%p?)/g, '$1<span class="up">▲ $2</span>');
      part = part.replace(/(^|[\s(>·])[\-−](\d[\d,.]*%p?)/g, '$1<span class="down">▼ $2</span>');
      return part;
    }).join('');
  }

  function fmtDate(d){
    var x = d.split('-');
    return x[0] + '년 ' + Number(x[1]) + '월 ' + Number(x[2]) + '일';
  }
  function monthLabel(m){ var x = m.split('-'); return x[0] + '년 ' + Number(x[1]) + '월'; }

  function renderList(){
    var q = $('q').value.trim().replace(/[.\-]/g, '/');
    var days = state.days.slice();
    if (state.desc) days.reverse();
    var groups = [];
    days.forEach(function(d){
      if (q){
        var key = Number(d.date.slice(5,7)) + '/' + Number(d.date.slice(8,10));
        var key2 = d.date.slice(5).replace('-', '/');
        if (key.indexOf(q) < 0 && key2.indexOf(q) < 0 && d.date.indexOf(q) < 0) return;
      }
      var g = groups[groups.length-1];
      if (!g || g.month !== d.month){ g = {month:d.month, items:[]}; groups.push(g); }
      g.items.push(d);
    });
    var html = groups.map(function(g){
      var n = g.items.filter(function(d){ return d.status === 'report'; }).length;
      return '<div class="month"><span>' + monthLabel(g.month) + '</span><small>리포트 ' + n + '일</small></div>' +
        g.items.map(function(d){
          var empty = d.status !== 'report';
          return '<button type="button" class="day' + (empty ? ' empty' : '') + (d.date === state.current ? ' active' : '') + '" data-date="' + d.date + '">' +
            '<span class="d">' + Number(d.date.slice(5,7)) + '/' + Number(d.date.slice(8,10)) + '<span class="w">' + d.wd + '</span></span>' +
            '<span class="f">' + (empty ? '자료 없음' : esc(d.formatLabel)) + '</span>' +
            '<span class="c">' + (empty ? '' : (d.charts ? '차트 ' + d.charts : '')) + '</span>' +
          '</button>';
        }).join('');
    }).join('');
    $('dates').innerHTML = html || '<p class="brand-sub" style="padding:12px">찾는 날짜가 없어요.</p>';
  }

  function neighbors(date){
    var reps = state.days.filter(function(d){ return true; }).map(function(d){ return d.date; });
    var i = reps.indexOf(date);
    return { prev: i > 0 ? reps[i-1] : null, next: i >= 0 && i < reps.length-1 ? reps[i+1] : null };
  }

  function renderDay(date, day){
    var meta = state.days.find(function(d){ return d.date === date; });
    var nb = neighbors(date);
    $('prev').disabled = !nb.prev;
    $('next').disabled = !nb.next;
    $('topdate').textContent = fmtDate(date) + ' (' + meta.wd + ')';
    state.charts = [];
    var html = '<div class="sheet">';
    if (!day){
      html += '<div class="report-head"><div><h2>' + fmtDate(date) + ' (' + meta.wd + ')</h2><div class="meta">자료 없음</div></div></div>';
      html += '<div class="empty-card"><h2>자료 없음</h2><p>이 날짜에는 저장된 모닝 리포트 자료가 없어요.<br>이전·다음 버튼이나 왼쪽 목록에서 다른 날짜를 골라 주세요.</p></div>';
    } else {
      html += '<div class="report-head"><div><h2>' + fmtDate(date) + ' (' + meta.wd + ')</h2><div class="meta">보낸 순서와 당시 형식 그대로 보여 드려요.</div></div><span class="badge">' + esc(day.formatLabel) + '</span></div>';
      if (day.notes && day.notes.length){
        html += '<div class="notice"><strong>확인이 필요한 점</strong><br>' + day.notes.map(esc).join('<br>') + '</div>';
      }
      day.blocks.forEach(function(b, bi){
        html += '<section class="part">';
        html += '<div class="part-label">' + (bi+1) + ' · <span>' + esc(b.title) + '</span></div>';
        if (b.type === 'md'){
          if (b.reconstructed) html += '<div class="notice">이 부분은 보낸 메시지 본문 파일이 없어 원본 데이터 파일로 다시 구성했어요.</div>';
          if (b.correction) html += '<div class="notice correction-notice"><strong>' + esc(b.correction.notice) + '</strong></div>';
          html += '<div class="md">' + renderMd(b.md) + '</div>';
          if (b.correction) html += '<details class="correction"><summary>' + esc(b.correction.title) + ' 펼쳐 보기</summary><div class="md">' + renderMd(b.correction.md) + '</div></details>';
        } else {
          if (b.note) html += '<p class="chart-note">' + esc(b.note) + '</p>';
          html += '<div class="charts">' + b.items.map(function(c){
            var idx = state.charts.length;
            state.charts.push(c);
            if (!c.src) return '<figure class="chart"><figcaption>' + esc(c.caption || c.file) + ' · 이미지 파일 없음</figcaption></figure>';
            return '<figure class="chart"><figcaption><span>' + esc(c.caption || c.file) + '</span><span class="hint">눌러서 크게 보기</span></figcaption>' +
              '<button type="button" data-chart="' + idx + '"><img loading="lazy" src="' + c.src + '" alt="' + esc(c.caption || c.file) + '"></button></figure>';
          }).join('') + '</div>';
        }
        if (b.source) html += '<div class="src">원본: ' + esc(b.source) + '</div>';
        html += '</section>';
      });
    }
    html += '</div>';
    $('paper').innerHTML = html;
    $('paper').scrollTop = 0;
    markWideTables();
  }

  function markWideTables(){
    Array.prototype.forEach.call(document.querySelectorAll('.tablewrap'), function(t){
      var wide = t.scrollWidth - t.clientWidth > 2;
      t.classList.toggle('wide', wide);
      var hint = t.previousElementSibling;
      if (hint && hint.classList.contains('scroll-hint')) hint.remove();
      if (wide){
        var h = document.createElement('div');
        h.className = 'scroll-hint';
        h.textContent = '표가 넓어요. 표를 옆으로 밀면 나머지 칸이 보여요 →';
        t.parentNode.insertBefore(h, t);
      }
    });
  }
  window.addEventListener('resize', function(){ markWideTables(); });

  function openDay(date, push){
    state.current = date;
    document.body.classList.remove('view-list');
    document.body.classList.add('view-detail');
    renderList();
    var meta = state.days.find(function(d){ return d.date === date; });
    if (!meta) return;
    if (push !== false) history.replaceState(null, '', '#' + date);
    if (meta.status !== 'report'){ renderDay(date, null); return; }
    if (state.cache[date]){ renderDay(date, state.cache[date]); return; }
    $('paper').innerHTML = '<div class="sheet"><p class="md">불러오는 중이에요…</p></div>';
    var my = seq;
    if (!loader) return;
    loader(date).then(function(day){
      if (my !== seq) return;            // 로그아웃·계정 전환 뒤에 도착한 응답은 버려요
      state.cache[date] = day;
      if (state.current === date) renderDay(date, day);
    }).catch(function(){
      if (my !== seq) return;
      $('paper').innerHTML = '<div class="sheet"><div class="empty-card"><h2>불러오지 못했어요</h2><p>계정의 리포트를 읽지 못했어요. 잠시 뒤 다시 열어 주세요.</p></div></div>';
    });
  }

  function move(step){
    var nb = neighbors(state.current);
    var t = step < 0 ? nb.prev : nb.next;
    if (t) openDay(t);
  }

  function openLb(i){
    state.lb = i;
    var c = state.charts[i];
    if (!c || !c.src) return;
    $('lbimg').src = c.src;
    $('lbimg').alt = c.caption || c.file;
    $('lbcap').textContent = c.caption || c.file;
    $('lbcount').textContent = (i+1) + ' / ' + state.charts.length;
    $('lightbox').hidden = false;
    state.zoom = false;
    $('lbstage').classList.remove('zoom');
    $('lbzoom').textContent = '원래 크기';
  }
  function closeLb(){ $('lightbox').hidden = true; }
  function lbMove(s){
    var n = state.charts.length;
    openLb((state.lb + s + n) % n);
  }

  $('dates').addEventListener('click', function(e){
    var b = e.target.closest('.day');
    if (b) openDay(b.dataset.date);
  });
  $('paper').addEventListener('click', function(e){
    var b = e.target.closest('[data-chart]');
    if (b) openLb(Number(b.dataset.chart));
  });
  $('prev').addEventListener('click', function(){ move(-1); });
  $('next').addEventListener('click', function(){ move(1); });
  $('back').addEventListener('click', function(){
    document.body.classList.add('view-list');
    document.body.classList.remove('view-detail');
  });
  $('sort').addEventListener('click', function(){
    state.desc = !state.desc;
    $('sort').textContent = state.desc ? '최신순' : '오래된순';
    renderList();
  });
  $('q').addEventListener('input', renderList);
  $('lbclose').addEventListener('click', closeLb);
  $('lbprev').addEventListener('click', function(){ lbMove(-1); });
  $('lbnext').addEventListener('click', function(){ lbMove(1); });
  $('lbzoom').addEventListener('click', function(){
    state.zoom = !state.zoom;
    $('lbstage').classList.toggle('zoom', state.zoom);
    $('lbzoom').textContent = state.zoom ? '화면에 맞추기' : '원래 크기';
  });
  $('lightbox').addEventListener('click', function(e){ if (e.target === $('lbstage')) closeLb(); });
  document.addEventListener('keydown', function(e){
    if (!$('lightbox').hidden){
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') lbMove(-1);
      if (e.key === 'ArrowRight') lbMove(1);
      return;
    }
    if (e.target && (e.target.tagName === 'INPUT')) return;
    if (e.key === 'ArrowLeft') move(-1);
    if (e.key === 'ArrowRight') move(1);
  });

  /* v3: 리포트는 사이트 파일이 아니라 로그인한 계정의 Firestore에서 읽어요 (archive-auth.js).
     여기서는 화면만 그리고, 데이터는 ArchiveView 로 받아요. 받은 내용은 메모리(state)에만 둬요. */
  var loader = null;   // function(date) -> Promise<day>  (Firestore에서 그날 본문 + 차트를 읽음)
  var seq = 0;
  function showIndex(idx){
    state.days = idx.days || [];
    state.cache = {};
    var reps = state.days.filter(function(d){ return d.status === 'report'; });
    var empt = state.days.length - reps.length;
    $('stats').textContent = state.days.length ? ('리포트 ' + reps.length + '일 · 자료 없음 ' + empt + '일 · ' + state.days[0].date.replace(/-/g,'.') + ' – ' + state.days[state.days.length-1].date.replace(/-/g,'.')) : '';
    renderList();
    if (!reps.length){ $('paper').innerHTML = '<div class="sheet"><div class="empty-card"><h2>아직 리포트가 없어요</h2><p>이 계정에 저장된 리포트가 없어요.</p></div></div>'; return; }
    var h = location.hash.replace('#','');
    var start = (/^\d{4}-\d{2}-\d{2}$/.test(h) && state.days.some(function(d){ return d.date === h; })) ? h : reps[reps.length-1].date;
    state.current = start;
    if (window.innerWidth > 760 || h) openDay(start, false);
  }
  function clearView(){
    seq++;
    closeLb();
    $('lbimg').removeAttribute('src');
    state.days = []; state.cache = {}; state.charts = []; state.current = null;
    $('dates').innerHTML = '';
    $('stats').textContent = '';
    $('q').value = '';
    $('topdate').textContent = '';
    $('prev').disabled = true; $('next').disabled = true;
    $('paper').innerHTML = '';
  }
  window.ArchiveView = {
    showIndex: showIndex,
    clear: clearView,
    setLoader: function(fn){ loader = fn; },
    showMessage: function(title, text){
      clearView();
      $('paper').innerHTML = '<div class="sheet"><div class="empty-card signed-out"><h2>' + esc(title) + '</h2>' + (text ? '<p>' + esc(text) + '</p>' : '') + '</div></div>';
    },
    current: function(){ return state.current; },
    memory: function(){ return { days: state.days.length, cached: Object.keys(state.cache).length, charts: state.charts.length }; }
  };
})();

