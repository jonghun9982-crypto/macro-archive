/* 거시경제 아카이브 — 앱 폰트 선택 (☰ 메뉴 > 화면 > 앱 폰트)
   Work Reporter의 앱 폰트 방식과 같아요. 목록은 index.html 머리의 MAFONTS.
   선택값은 화면 설정으로만 기기에 저장해요(macroArchive.font). 리포트 데이터는 저장하지 않아요. */
(function(){'use strict';
var FKEY='macroArchive.font';
var FFAM={
  system:'var(--font-sys)',
  pretendard:'"Pretendard Variable",Pretendard,var(--font-sys)',
  dodum:'"Gowun Dodum",var(--font-sys)',
  sans:'sans-serif',
  serif:'"Gowun Batang","Noto Serif KR","AppleMyungjo","Batang",serif',
  mono:'"Nanum Gothic Coding","D2Coding",ui-monospace,Menlo,Consolas,monospace'
};
function list(){ return window.MAFONTS || []; }
function cur(){ var k=document.documentElement.getAttribute('data-font')||'system'; return list().some(function(x){return x.k===k})?k:'system'; }
function nameOf(k){ var n=k; list().forEach(function(f){ if(f.k===k) n=f.n; }); return n; }
function render(){
  var box=document.getElementById('fontList'); if(!box) return;
  var c=cur();
  box.innerHTML=list().map(function(f){
    var on=f.k===c;
    return '<button type="button" class="font-opt'+(on?' on':'')+'" role="menuitemradio" aria-checked="'+on+'" data-font="'+f.k+'" data-gc="font-'+f.k+'" style="font-family:'+FFAM[f.k].replace(/"/g,'&quot;')+'">'
      + '<span><b>'+f.n+'</b><small>'+f.d+'</small></span><span class="chk">'+(on?'✓':'')+'</span></button>';
  }).join('');
  var lab=document.getElementById('fontCur'); if(lab){ lab.textContent=nameOf(c); lab.style.fontFamily=FFAM[c]; }
}
function setFont(k){
  var f=list().filter(function(x){return x.k===k})[0] || list()[0]; if(!f) return;
  try{ localStorage.setItem(FKEY, f.k); }catch(e){}
  document.documentElement.setAttribute('data-font', f.k);
  if(window.maLoadFont) maLoadFont(f.k);
  render();
}
function toggle(open){
  var btn=document.getElementById('fontBtn'), box=document.getElementById('fontList'); if(!btn||!box) return;
  var show = open==null ? box.hidden : open;
  if(show) list().forEach(function(f){ if(window.maLoadFont) maLoadFont(f.k); });   // 목록을 열 때만 미리보기용으로 나머지 웹폰트를 받아요
  box.hidden=!show;
  btn.setAttribute('aria-expanded', String(show));
  btn.classList.toggle('on', show);
  if(show) render();
}
function boot(){
  var btn=document.getElementById('fontBtn'), box=document.getElementById('fontList');
  if(btn) btn.onclick=function(){ toggle(); };
  if(box) box.addEventListener('click', function(e){
    var b=e.target.closest('.font-opt'); if(!b) return;
    setFont(b.getAttribute('data-font'));
  });
  render();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.MacroFont={ set:setFont, current:cur, open:function(){ toggle(true); } };
})();
