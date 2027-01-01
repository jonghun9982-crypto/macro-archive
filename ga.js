/* Google Analytics 4 — 거시경제 아카이브
   화면 방문과 버튼 사용 횟수만 세요. 리포트 내용·날짜·계정 이름·이메일은 보내지 않아요.
   - ?me=1 로 열면 이 기기를 분석에서 빼요 (메뉴의 "내 기기 분석 제외" 스위치와 같은 설정).
   - 이벤트는 정해진 이름만 보내고, 값은 소문자·숫자·_·- 만 허용해요.
   - 측정 ID가 자리표시값이면 gtag를 불러오지 않아요. */
(function(){'use strict';
var ID=(window.MACRO_CONFIG&&window.MACRO_CONFIG.ga4)||'', APP='macro-archive', K='ga_optout';
var configured=/^G-[A-Z0-9]{6,}$/.test(ID) && ID.indexOf('PLACEHOLDER')<0;
try{if(/[?&]me=1(?:&|$)/.test(location.search))localStorage.setItem(K,'1')}catch(e){}
var off=false;try{off=localStorage.getItem(K)==='1'}catch(e){}
if(off&&configured)window['ga-disable-'+ID]=true;
window.dataLayer=window.dataLayer||[];
function gtag(){window.dataLayer.push(arguments)}
window.gtag=window.gtag||gtag;
window.gaEvent=function(name,params){if(!configured||off||window['ga-disable-'+ID])return;if(!/^[a-z0-9_]{1,40}$/.test(name))return;
 var p={};if(params)for(var k in params){var v=params[k];if(/^[a-z0-9_\-]{1,40}$/.test(String(v)))p[k]=String(v)}
 try{gtag('event',name,p)}catch(e){}};
var loaded=false;
function load(){if(loaded||!configured||off)return;loaded=true;
 gtag('js',new Date());
 gtag('config',ID,{anonymize_ip:true,allow_google_signals:false,allow_ad_personalization_signals:false,page_title:APP,page_location:location.origin+location.pathname,page_referrer:''});
 var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+ID;(document.head||document.documentElement).appendChild(s);}
load();
function bind(){var c=document.getElementById('gaOpt');if(!c)return;c.checked=off;
 c.addEventListener('change',function(){try{if(c.checked){localStorage.setItem(K,'1');off=true;if(configured)window['ga-disable-'+ID]=true}else{localStorage.removeItem(K);off=false;if(configured)window['ga-disable-'+ID]=false;load()}}catch(e){}})}
window.gaBind=bind;
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind);else bind();
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-gc]');if(!b||b.disabled)return;var n=b.getAttribute('data-gc');
 window.gaEvent('button_tap',{button:n})},true);
})();
