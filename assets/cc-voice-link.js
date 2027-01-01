/* voice-call.html: what the customer sees after pressing the button in WhatsApp (?from=wa&c=<conversation>).
   When the call ends its result is kept for the inbox, which shows it in that conversation (cc-inbox-voice.js). */
(function () {
  'use strict';
  var V = window.CCV, q = new URLSearchParams(location.search), box = document.querySelector('[data-call]'), S = V.load(), key = q.get('c') || '', chat = q.get('from') === 'chat', back = chat ? 'العودة إلى الدردشة' : 'العودة إلى واتساب';
  function open() {
    var d = document.createElement('div'); box.textContent = ''; box.appendChild(d);
    V.call(d, {
      S: S, color: '#2C4473', from: chat ? 'chat' : 'wa', sound: true, view: V.active(S) && S.places[chat ? 'chat' : 'wa'].on ? '' : 'full', typeLabel: back,
      onEnd: function (r) { r.key = key; r.id = Date.now(); V.keepLast(r); },
      onType: function () { box.innerHTML = '<div class="vc"><div class="vc-c"><h2>يمكنك إغلاق هذه الصفحة</h2><p>في التطبيق يعود العميل هنا إلى محادثته' + (chat ? ' في الموقع' : ' في واتساب') + '.</p><button type="button" class="vc-b" data-re>مكالمة جديدة</button></div></div>'; box.querySelector('[data-re]').addEventListener('click', open); }
    });
  }
  if (window.speechSynthesis) speechSynthesis.getVoices();
  if (q.get('old')) { // the link's time is over (settings: «إذا فتح رابطاً منتهياً»)
    box.innerHTML = '<div class="vc"><div class="vc-c"><h2>انتهت صلاحية الرابط</h2><p>' + (S.inv.renew ? 'اطلبوا رابطاً جديداً، وسيصلكم في محادثة واتساب خلال لحظات.' : 'راسلونا في واتساب لنرسل لكم رابطاً جديداً.') + '</p>' + (S.inv.renew ? '<button type="button" class="vc-b" data-nw>طلب رابط جديد</button>' : '') + '</div></div>';
    var nw = box.querySelector('[data-nw]'); if (nw) nw.addEventListener('click', function () { box.querySelector('.vc-c').innerHTML = '<h2>أُرسل الطلب</h2><p>سيصلكم الرابط الجديد في محادثتنا على واتساب.</p>'; });
    return;
  }
  try { localStorage.setItem('ccVoiceOpened', key + '|' + Date.now()); } catch (e) { /* private mode */ }
  open();
})();
