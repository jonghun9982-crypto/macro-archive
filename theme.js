/* 거시경제 아카이브 — 테마 선택 (☰ 메뉴 > 화면 > 테마)
   시스템 설정 따라가기(기본) · 다크 · 라이트. 앱 폰트 목록과 같은 방식으로 보여 줘요.
   선택값은 화면 설정으로만 기기에 저장해요(macroArchive.theme). 리포트 데이터는 저장하지 않아요.
   첫 화면을 그리기 전 적용은 index.html 머리의 인라인 스크립트(window.maApplyTheme)가 해요. */
(function(){'use strict';
var TKEY='macroArchive.theme';
var THEMES=[
  {k:'system',n:'시스템 설정 따라가기',d:'기기의 다크·라이트 설정을 따라요'},
  {k:'dark',n:'다크',d:'버건디·잉크 바탕'},
  {k:'light',n:'라이트',d:'차가운 흰 바탕'}];
function cur(){ var k='system'; try{ k=localStorage.getItem(TKEY)||'system'; }catch(e){} return THEMES.some(function(x){return x.k===k})?k:'system'; }
function nameOf(k){ var n=k; THEMES.forEach(function(t){ if(t.k===k) n=t.n; }); return n; }
function render(){
  var box=document.getElementById('themeList'); if(!box) return;
  var c=cur();
  box.innerHTML=THEMES.map(function(t){
    var on=t.k===c;
    return '<button type="button" class="font-opt theme-opt'+(on?' on':'')+'" role="menuitemradio" aria-checked="'+on+'" data-theme-opt="'+t.k+'" data-gc="theme-'+t.k+'">'
      + '<span class="theme-sw '+t.k+'" aria-hidden="true"></span><span class="theme-txt"><b>'+t.n+'</b><small>'+t.d+'</small></span><span class="chk">'+(on?'✓':'')+'</span></button>';
  }).join('');
  var lab=document.getElementById('themeCur'); if(lab) lab.textContent=nameOf(c);
}
function setTheme(k){
  if(!THEMES.some(function(x){return x.k===k})) k='system';
  try{ localStorage.setItem(TKEY, k); }catch(e){}
  if(window.maApplyTheme) maApplyTheme();
  render();
}
function toggle(open){
  var btn=document.getElementById('themeBtn'), box=document.getElementById('themeList'); if(!btn||!box) return;
  var show = open==null ? box.hidden : open;
  box.hidden=!show;
  btn.setAttribute('aria-expanded', String(show));
  btn.classList.toggle('on', show);
  if(show) render();
}
function boot(){
  var btn=document.getElementById('themeBtn'), box=document.getElementById('themeList');
  if(btn) btn.onclick=function(){ toggle(); };
  if(box) box.addEventListener('click', function(e){
    var b=e.target.closest('.theme-opt'); if(!b) return;
    setTheme(b.getAttribute('data-theme-opt'));
  });
  render();
}
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', boot); else boot();
window.MacroTheme={ set:setTheme, current:cur, open:function(){ toggle(true); } };
})();
