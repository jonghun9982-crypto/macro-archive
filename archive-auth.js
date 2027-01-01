/* 거시경제 아카이브 — 로그인 · 계정 리포트 읽기 · 메뉴
   - 시작할 때 로그인 화면(Google 로그인만, "로그인 없이 쓰기" 없음).
   - 리포트는 로그인한 Google 계정의 Firestore users/{uid}/apps/macroArchive 에서만 읽어요.
       meta/index                 날짜 목록 (로그인 직후 1회)
       reports/{날짜}              그날 본문 (날짜를 열 때)
       reports/{날짜}/charts/{id}  차트 이미지 base64 (날짜를 열 때만)
     읽은 내용은 메모리에만 두고, 기기 저장소(localStorage 등)에는 리포트를 쓰지 않아요.
     Firestore 오프라인 저장(IndexedDB 캐시)도 켜지 않아요. 항상 서버에서 읽어요.
   - 앱은 리포트를 쓰지 않아요(읽기 전용). 새 리포트는 매일 업로드 작업이 계정에 써 넣어요.
   - 로그아웃하면 메모리를 비우고, 목록·본문 없이 "로그인하면 리포트가 보여요"만 보여 줘요.
   - 계정이 바뀌면 이전 계정 내용을 먼저 비우고 새 계정 것을 읽어요. */
(function(){'use strict';
var C = window.MACRO_CONFIG || {};
var CFG = C.firebase || {};
var APP = C.appPath || 'macroArchive';
var SDK = 'https://www.gstatic.com/firebasejs/' + (C.sdkVersion || '10.12.5') + '/';
var $ = function(s){ return document.querySelector(s); };
var esc = function(x){ return String(x == null ? '' : x).replace(/[<>&"]/g, function(c){ return {'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]; }); };
function ga(n, p){ try{ if (window.gaEvent) window.gaEvent(n, p); }catch(e){} }

var configured = !!CFG.apiKey && String(CFG.apiKey).indexOf('PLACEHOLDER') < 0;
var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* 로컬 시안: 설정값이 자리표시이고 localhost 이면 가짜 Firebase(/__fake__/)를 써요. 실제 사이트에서는 절대 쓰지 않아요. */
var useFake = !configured && local;
if (useFake) SDK = '/__fake__/';

var F = null, auth = null, db = null, user = null, authKnown = false;
var loadedUid = '', loadSeq = 0, everSignedIn = false, signedOutByUser = false;
var sync = { state: 'idle', at: '', reads: 0, msg: '' };
var dayCache = {};   // 메모리 캐시 (계정별). 로그아웃하면 비워요.

/* ---------- 화면 상태 ---------- */
function setMode(m){ document.body.setAttribute('data-mode', m); }
function showGate(msg){
  setMode('gate');
  var e = $('#gateMsg'); if (e) e.textContent = msg || '';
  var b = $('#gateLogin'); if (b) b.disabled = !configured && !useFake;
  if (!configured && !useFake && e) e.textContent = 'Firebase 연결 설정이 아직 없어요. 설정값을 넣으면 로그인할 수 있어요.';
}
function showLoading(text){
  setMode('loading');
  window.ArchiveView.clear();
  $('#paper').innerHTML = '<div class="sheet"><div class="empty-card"><h2>' + esc(text || '계정 리포트를 불러오는 중이에요') + '</h2></div></div>';
}
function showSignedOut(text){
  setMode('signedout');
  window.ArchiveView.showMessage('로그인하면 리포트가 보여요', text || '');
  document.body.classList.remove('view-detail');
  document.body.classList.add('view-list');
}
function wipeMemory(){ dayCache = {}; loadedUid = ''; window.ArchiveView.clear(); }

/* ---------- Firebase 불러오기 ---------- */
var loading = null;
function loadSdk(){
  if (loading) return loading;
  if (!configured && !useFake){ authKnown = true; showGate(); return Promise.resolve(); }
  loading = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]).then(function(m){
    F = { a: m[0], au: m[1], fs: m[2] };
    var app = F.a.getApps().length ? F.a.getApp() : F.a.initializeApp(CFG);
    /* 로그인 상태만 브라우저가 기억해요(Firebase 기본). 리포트 내용은 저장하지 않아요. */
    auth = F.au.initializeAuth(app, { persistence: [F.au.indexedDBLocalPersistence, F.au.browserLocalPersistence], popupRedirectResolver: F.au.browserPopupRedirectResolver });
    db = F.fs.getFirestore(app);   // 메모리 캐시만 (오프라인 저장 안 켬)
    F.au.getRedirectResult(auth).catch(function(e){ gateError(e); });
    F.au.onAuthStateChanged(auth, onAuth);
  }).catch(function(){ authKnown = true; showGate('로그인 기능을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'); });
  return loading;
}
function gateError(e){
  var c = (e && e.code) || String(e || '');
  var msg = '';
  if (/popup-closed|cancelled-popup/.test(c)) msg = '';
  else if (/popup-blocked/.test(c)) msg = '팝업이 막혀 있어요. 팝업을 허용하고 다시 눌러 주세요.';
  else if (/network/.test(c)) msg = '인터넷 연결을 확인해 주세요.';
  else if (/unauthorized-domain/.test(c)) msg = '이 주소에서는 로그인이 허용되지 않았어요.';
  else if (c) msg = '로그인하지 못했어요. 다시 시도해 주세요.';
  var el = $('#gateMsg'); if (el) el.textContent = msg;
}

function onAuth(u){
  authKnown = true;
  var prev = user;
  user = u || null;
  if (user){
    everSignedIn = true; signedOutByUser = false;
    if (!prev || prev.uid !== user.uid){
      wipeMemory();                 // 계정이 바뀌면 이전 계정 내용부터 비워요
      loadIndex(user.uid);
    }
  } else {
    wipeMemory();
    if (everSignedIn || signedOutByUser) showSignedOut();
    else showGate();
  }
  renderDrawer();
}

/* ---------- 로그인 · 로그아웃 ---------- */
function login(){
  if (!F){ loadSdk(); return; }
  var p = new F.au.GoogleAuthProvider();
  p.setCustomParameters({ prompt: 'select_account' });
  ga('login_start');
  F.au.signInWithPopup(auth, p).catch(function(e){
    var c = e.code || String(e);
    if (c === 'auth/operation-not-supported-in-environment' || c === 'auth/popup-blocked'){
      F.au.signInWithRedirect(auth, p).catch(gateError); return;
    }
    gateError(e);
  });
}
function logout(){
  if (!confirm('로그아웃할까요?\n리포트는 계정에 그대로 있고, 로그아웃하면 화면에서 사라져요.')) return;
  signedOutByUser = true;
  closeDrawer();
  ga('logout');
  wipeMemory();
  if (F && auth) F.au.signOut(auth).catch(function(){});
  else { user = null; showSignedOut(); }
}

/* ---------- Firestore 읽기 (서버에서만) ---------- */
function getDocServer(ref){ var fs = F.fs; return fs.getDocFromServer ? fs.getDocFromServer(ref) : fs.getDoc(ref); }
function getDocsServer(ref){ var fs = F.fs; return fs.getDocsFromServer ? fs.getDocsFromServer(ref) : fs.getDocs(ref); }
function base(uid){ return ['users', uid, 'apps', APP]; }
function hhmm(){ var d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }

function loadIndex(uid){
  var my = ++loadSeq;
  showLoading('계정 리포트를 불러오는 중이에요');
  sync.state = 'loading'; renderDrawer();
  var fs = F.fs;
  getDocServer(fs.doc(db, base(uid).concat(['meta', 'index']).join('/'))).then(function(s){
    if (my !== loadSeq || !user || user.uid !== uid) return;
    sync.reads += 1;
    loadedUid = uid;
    sync.state = 'ok'; sync.at = hhmm(); sync.msg = '';
    setMode('user');
    if (!s.exists()){
      window.ArchiveView.clear();
      $('#paper').innerHTML = '<div class="sheet"><div class="empty-card"><h2>아직 리포트가 없어요</h2><p>이 계정에 저장된 리포트가 없어요.</p></div></div>';
    } else {
      window.ArchiveView.showIndex(s.data());
    }
    ga('archive_open');
    renderDrawer();
  }).catch(function(e){
    if (my !== loadSeq || !user || user.uid !== uid) return;
    sync.state = 'err'; sync.msg = (e && e.code) || '';
    setMode('user');
    window.ArchiveView.clear();
    $('#paper').innerHTML = '<div class="sheet"><div class="empty-card"><h2>리포트를 불러오지 못했어요</h2><p>인터넷 연결을 확인하고 메뉴의 "다시 읽기"를 눌러 주세요.</p></div></div>';
    renderDrawer();
  });
}

function loadDay(date){
  var uid = user && user.uid;
  if (!uid || loadedUid !== uid) return Promise.reject(new Error('signed-out'));
  if (dayCache[date] && dayCache[date].uid === uid) return Promise.resolve(dayCache[date].day);
  var fs = F.fs;
  var rpath = base(uid).concat(['reports', date]);
  return getDocServer(fs.doc(db, rpath.join('/'))).then(function(s){
    sync.reads += 1;
    if (!s.exists()) return null;
    var day = s.data();
    var need = (day.chartIds || []).length;
    if (!need) return day;
    return getDocsServer(fs.collection(db, rpath.concat(['charts']).join('/'))).then(function(qs){
      sync.reads += qs.size;
      var charts = {};
      var waits = [];
      qs.forEach(function(d){
        var v = d.data();
        if ((v.parts || 1) > 1){
          waits.push(getDocsServer(fs.collection(db, rpath.concat(['charts', d.id, 'parts']).join('/'))).then(function(ps){
            sync.reads += ps.size;
            var arr = [];
            ps.forEach(function(p){ arr[p.data().i] = p.data().data; });
            charts[d.id] = 'data:' + (v.mime || 'image/webp') + ';base64,' + arr.join('');
          }));
        } else {
          charts[d.id] = 'data:' + (v.mime || 'image/webp') + ';base64,' + v.data;
        }
      });
      return Promise.all(waits).then(function(){
        (day.blocks || []).forEach(function(b){
          if (b.type !== 'charts') return;
          (b.items || []).forEach(function(c){ c.src = c.chartId && charts[c.chartId] ? charts[c.chartId] : null; });
        });
        return day;
      });
    });
  }).then(function(day){
    if (!user || user.uid !== uid) throw new Error('signed-out');
    if (day) dayCache[date] = { uid: uid, day: day };
    renderDrawer();
    return day;
  });
}

/* ---------- 메뉴(드로어) ---------- */
var opened = false;
function openDrawer(){
  var d = $('#drawer'), b = $('#dwBg'); if (!d) return;
  opened = true; b.hidden = false; d.hidden = false;
  requestAnimationFrame(function(){ d.classList.add('in'); b.classList.add('in'); });
  $('#menuBtn').setAttribute('aria-expanded', 'true');
  renderDrawer();
  ga('drawer_open');
}
function closeDrawer(){
  var d = $('#drawer'), b = $('#dwBg'); if (!d || !opened) return;
  opened = false; d.classList.remove('in'); b.classList.remove('in');
  $('#menuBtn').setAttribute('aria-expanded', 'false');
  setTimeout(function(){ if (!opened){ d.hidden = true; b.hidden = true; } }, 220);
}
function renderDrawer(){
  var acct = $('#dwAcct'), st = $('#dwSync'); if (!acct) return;
  if (user){
    var nm = user.displayName || (user.email || '').split('@')[0] || '내 계정';
    acct.innerHTML = '<div class="dw-prof"><span class="dw-av">' + esc(Array.from(nm)[0].toUpperCase()) + '</span><div><b>' + esc(nm) + '</b><small>' + esc(user.email || '') + '</small></div></div>'
      + '<p class="dw-note">리포트는 이 Google 계정에만 저장돼요.</p>'
      + '<button type="button" class="dw-btn" id="dwLogout" data-gc="logout">로그아웃</button>';
    $('#dwLogout').onclick = logout;
  } else {
    acct.innerHTML = '<p class="dw-note">로그인하지 않았어요.</p>'
      + '<button type="button" class="gbtn dw-g" id="dwLogin" data-gc="drawer-login">' + GICON + '<span>Google로 로그인</span></button>';
    $('#dwLogin').onclick = function(){ closeDrawer(); login(); };
  }
  var txt = '', cls = '';
  if (!user){ txt = '로그인하면 계정 리포트를 읽어요'; }
  else if (sync.state === 'loading'){ txt = '계정 리포트를 읽는 중'; cls = 'wait'; }
  else if (sync.state === 'err'){ txt = '계정 리포트를 읽지 못했어요'; cls = 'warn'; }
  else if (navigator.onLine === false){ txt = '오프라인 · 계정에서 읽을 수 없어요'; cls = 'warn'; }
  else { txt = '계정에서 읽음'; cls = 'ok'; }
  st.innerHTML = '<div class="dw-row"><span><b class="dw-st ' + cls + '">' + esc(txt) + '</b>' + (user && sync.at && sync.state === 'ok' ? '<small>마지막 읽기 ' + esc(sync.at) + '</small>' : '') + '</span>'
    + (user ? '<button type="button" class="dw-btn" id="dwReload" data-gc="reload"' + (navigator.onLine === false ? ' disabled' : '') + '>다시 읽기</button>' : '') + '</div>'
    + '<p class="dw-note">리포트는 로그인한 Google 계정(Firestore)에서만 읽어요. 이 기기에는 리포트를 저장하지 않고, 화면 설정만 남아요. 새 리포트는 매일 계정에 자동으로 추가돼요.</p>';
  var r = $('#dwReload'); if (r) r.onclick = function(){ if (user){ dayCache = {}; ga('reload'); loadIndex(user.uid); } };
}
var GICON = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.7 24c0-1.6.3-3.1.8-4.6l-7.9-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.7-6c-2.1 1.4-4.8 2.3-7.8 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"/></svg>';

function boot(){
  window.ArchiveView.setLoader(loadDay);
  document.querySelectorAll('.gicon').forEach(function(e){ e.innerHTML = GICON; });
  $('#gateLogin').onclick = login;
  $('#menuBtn').onclick = openDrawer;
  $('#dwClose').onclick = closeDrawer;
  $('#dwBg').onclick = closeDrawer;
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && opened) closeDrawer(); });
  showGate();
  loadSdk();
  renderDrawer();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();

/* 테스트용 상태 보기 (읽기만) */
window.MacroArchive = {
  state: function(){ return { mode: document.body.getAttribute('data-mode'), uid: user ? user.uid : '', loadedUid: loadedUid, cachedDays: Object.keys(dayCache).length, reads: sync.reads, fake: useFake }; }
};
})();
