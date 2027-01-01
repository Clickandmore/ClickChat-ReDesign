/* voice-call.html: what the customer sees after pressing the button in WhatsApp (?from=wa&c=<conversation>).
   When the call ends its result is kept for the inbox, which shows it in that conversation (cc-inbox-voice.js). */
(function () {
  'use strict';
  var V = window.CCV, q = new URLSearchParams(location.search), box = document.querySelector('[data-call]'), S = V.load(), key = q.get('c') || '', chat = q.get('from') === 'chat', back = chat ? 'العودة إلى الدردشة' : 'العودة إلى واتساب';
  function open() {
    var d = document.createElement('div'); box.textContent = ''; box.appendChild(d);
    V.call(d, {
      S: S, color: '#2C4473', from: chat ? 'chat' : 'wa', sound: true, view: S.on && S.places[chat ? 'chat' : 'wa'].on ? '' : 'full', typeLabel: back,
      onEnd: function (r) { r.key = key; r.id = Date.now(); V.keepLast(r); },
      onType: function () { box.innerHTML = '<div class="vc"><div class="vc-c"><h2>يمكنك إغلاق هذه الصفحة</h2><p>في التطبيق يعود العميل هنا إلى محادثته' + (chat ? ' في الموقع' : ' في واتساب') + '.</p><button type="button" class="vc-b" data-re>مكالمة جديدة</button></div></div>'; box.querySelector('[data-re]').addEventListener('click', open); }
    });
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  try { localStorage.setItem('ccVoiceOpened', key + '|' + Date.now()); } catch (e) { /* private mode */ }
  open();
})();
