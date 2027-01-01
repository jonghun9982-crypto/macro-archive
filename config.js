/* 거시경제 아카이브 — 연결 설정 (실제 값, 2027-01-02 연결)
   Firebase 설정값과 GA4 측정 ID는 아직 없어요. 실제 연결할 때 이 파일의 값만 바꿔요.
   - 자리표시값(PLACEHOLDER 로 시작)인 동안에는 실제 Firebase·GA4에 연결하지 않아요.
   - Firebase 웹 설정값은 비밀이 아니에요(도메인 제한 + 본인 전용 보안 규칙으로 보호). 서비스 계정 키는 여기에 절대 넣지 않아요. */
window.MACRO_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyDO1aAng3aZcWiBiRYSXVghmXSURUisohQ',
    authDomain: 'macro-archive-app.firebaseapp.com',
    projectId: 'macro-archive-app',
    storageBucket: 'macro-archive-app.firebasestorage.app',
    messagingSenderId: '156714011491',
    appId: '1:156714011491:web:1f3f1c0ce436a8c4fc2156',
    measurementId: 'G-EG9GHCWRZ3'
  },
  ga4: 'G-EG9GHCWRZ3',
  sdkVersion: '10.12.5',          // 기존 앱들과 같은 gstatic 모듈 버전
  appPath: 'macroArchive'         // users/{uid}/apps/macroArchive/...
};
