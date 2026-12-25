// Convenience entry screen only. Firestore authorization remains in Firebase Auth/Rules.
(() => {
  const digest = '030cd55a04cbcd3c5fdf358913cbca78a11773ce457fb09fad8c5032b4f54acc';
  const cookieName = 'excel_transfer_entry';
  const path = new URL('.', document.currentScript.src).pathname;
  if (document.cookie.split(';').some(part => part.trim() === `${cookieName}=${digest}`)) return;
  document.documentElement.setAttribute('data-entry-locked', '');
  const style = document.createElement('style');
  style.textContent = `html[data-entry-locked] body > :not(#entry-login) { display:none!important; }
    #entry-login { box-sizing:border-box; min-height:100vh; width:100%; display:grid; place-items:center; padding:24px; background:#f5f7f4; color:#19352e; font-family:"Malgun Gothic",sans-serif; }
    #entry-login form { width:min(360px,100%); box-sizing:border-box; padding:30px; border:1px solid #dce5dd; border-radius:16px; background:white; }
    #entry-login h1 { margin:0 0 24px; font-size:24px; }
    #entry-login label { display:grid; gap:8px; margin:16px 0; font-size:14px; }
    #entry-login input { box-sizing:border-box; width:100%; padding:12px; border:1px solid #b6c9bd; border-radius:7px; font:inherit; }
    #entry-login button { width:100%; margin-top:8px; padding:12px; border:0; border-radius:7px; background:#285d45; color:white; font:inherit; cursor:pointer; }
    #entry-login [role=status] { font-size:13px; color:#922f20; line-height:1.6; }
    #entry-login :focus-visible { outline:3px solid #aa7618; outline-offset:2px; }`;
  document.head.append(style);
  document.addEventListener('DOMContentLoaded', () => {
    const host = document.createElement('div'); host.id = 'entry-login';
    host.innerHTML = '<form><h1>교회 재정 업무 로그인</h1><label>아이디<input name="username" autocomplete="username" required></label><label>비밀번호<input name="password" type="password" autocomplete="current-password" required></label><button type="submit">로그인</button><p role="status" aria-live="polite"></p></form>';
    document.body.prepend(host);
    const form = host.querySelector('form'), status = host.querySelector('[role=status]'), button = host.querySelector('button');
    form.onsubmit = async event => {
      event.preventDefault(); if (button.disabled) return;
      button.disabled = true; status.textContent = '';
      const username = form.elements.username.value.trim(), password = form.elements.password.value;
      form.elements.password.value = '';
      try {
        const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`excel-transfer-entry-v1:${username}:${password}`));
        const actual = Array.from(new Uint8Array(buffer), value => value.toString(16).padStart(2,'0')).join('');
        if (actual !== digest) { status.textContent = '아이디 또는 비밀번호를 확인하세요.'; form.elements.password.focus(); return; }
        // No Expires/Max-Age: shared by tabs, retained only for the browser session.
        document.cookie = `${cookieName}=${digest}; Path=${path}; Secure; SameSite=Strict`;
        if (!document.cookie.split(';').some(part => part.trim() === `${cookieName}=${digest}`)) throw new Error('쿠키를 허용한 뒤 다시 로그인하세요.');
        document.documentElement.removeAttribute('data-entry-locked'); host.remove();
      } catch (error) { status.textContent = error.message || '로그인 처리에 실패했습니다.'; }
      finally { button.disabled = false; }
    };
    form.elements.username.focus();
  }, {once:true});
})();
