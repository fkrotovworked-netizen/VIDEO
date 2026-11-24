/* Дополнения после созвона 19.11: форма заявки → ВКонтакте, переход из «Направлений» в расписание. */
(function () {
  var VK_CHAT = 'https://vk.me/spartakfitnes';

  /* ---------- Направления → фильтр расписания ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-dir-go]');
    if (!a) return;
    var dir = a.getAttribute('data-dir-go');
    var chips = document.querySelectorAll('[data-dirs] .chip');
    for (var i = 0; i < chips.length; i++) {
      if (chips[i].getAttribute('data-dir') === dir) {
        if (chips[i].getAttribute('aria-pressed') !== 'true') chips[i].click();
        break;
      }
    }
  });

  /* ---------- Лайнап направлений: раскрытие по одному ---------- */
  var heads = document.querySelectorAll('.lu__head');
  function setOpen(h, open) {
    h.setAttribute('aria-expanded', open ? 'true' : 'false');
    var p = document.getElementById(h.getAttribute('aria-controls'));
    if (p) { if (open) p.removeAttribute('inert'); else p.setAttribute('inert', ''); }
  }
  for (var k = 0; k < heads.length; k++) {
    setOpen(heads[k], false);
    heads[k].addEventListener('click', function () {
      var willOpen = this.getAttribute('aria-expanded') !== 'true';
      for (var m = 0; m < heads.length; m++) if (heads[m] !== this) setOpen(heads[m], false);
      setOpen(this, willOpen);
    });
  }


  /* ---------- Зал: просмотр фото ---------- */
  (function () {
    var box = document.querySelector('[data-gymbox]');
    var btns = document.querySelectorAll('[data-gym-open]');
    if (!box || !btns.length || typeof box.showModal !== 'function') return;
    var img = box.querySelector('[data-gymbox-img]');
    var num = box.querySelector('[data-gymbox-num]');
    var title = box.querySelector('[data-gymbox-title]');
    var desc = box.querySelector('[data-gymbox-desc]');
    var cur = 0, opener = null, x0 = null;
    function show(i) {
      cur = (i + btns.length) % btns.length;
      var b = btns[cur];
      img.src = b.getAttribute('data-full');
      img.alt = b.querySelector('img').alt;
      num.textContent = (cur < 9 ? '0' : '') + (cur + 1) + ' / ' + (btns.length < 10 ? '0' : '') + btns.length;
      title.textContent = b.getAttribute('data-title');
      desc.textContent = b.getAttribute('data-desc');
    }
    for (var i = 0; i < btns.length; i++) btns[i].addEventListener('click', function () {
      opener = this;
      show(+this.getAttribute('data-gym-open'));
      box.showModal();
    });
    box.addEventListener('click', function (e) {
      var s = e.target.closest('[data-gymbox-step]');
      if (s) return show(cur + +s.getAttribute('data-gymbox-step'));
      if (e.target.closest('[data-gymbox-close]') || e.target === box || e.target.classList.contains('gymbox__fig')) box.close();
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') show(cur + 1);
      else if (e.key === 'ArrowLeft') show(cur - 1);
    });
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
    });
    box.addEventListener('close', function () { if (opener) opener.focus(); });
  })();

  /* ---------- Зал на телефоне: вертикальный скролл ведёт ленту вбок ---------- */
  (function () {
    var sec = document.getElementById('gym');
    var stage = sec && sec.querySelector('[data-gym-stage]');
    var grid = sec && sec.querySelector('[data-gym]');
    var run = sec && sec.querySelector('[data-gym-run]');
    var bar = sec && sec.querySelector('[data-gym-bar]');
    var count = sec && sec.querySelector('[data-gym-count]');
    if (!sec || !stage || !grid || !run) return;
    var mq = window.matchMedia('(max-width: 699px) and (prefers-reduced-motion: no-preference)');
    var on = false, ticking = false;
    function dist() { return Math.max(0, grid.scrollWidth - document.documentElement.clientWidth); }
    function update() {
      ticking = false;
      if (!on) return;
      var d = dist();
      // лента начинает ехать, когда сцена прилипла; едет ровно столько, какой высоты дорожка под ней
      var start = run.getBoundingClientRect().top - stage.offsetHeight - parseFloat(getComputedStyle(stage).top);
      var p = d ? Math.min(1, Math.max(0, -start / d)) : 0;
      grid.style.transform = 'translate3d(' + (-p * d).toFixed(1) + 'px,0,0)';
      if (bar) bar.style.setProperty('--p', p.toFixed(4));
      if (count) { var i = Math.round(p * (grid.children.length - 1)) + 1; count.textContent = (i < 10 ? '0' : '') + i; }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    function apply() {
      on = mq.matches;
      sec.classList.toggle('is-pinned', on);
      sec.style.setProperty('--gym-n', grid.children.length);
      if (!on) { grid.style.transform = ''; if (bar) bar.style.removeProperty('--p'); }
      update();
      // высота страницы изменилась — пусть анимации ниже пересчитают позиции
      window.dispatchEvent(new Event('resize'));
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    if (mq.addEventListener) mq.addEventListener('change', apply); else mq.addListener(apply);
    apply();
  })();

  /* ---------- Форма заявки ---------- */
  var form = document.querySelector('[data-lead]');
  if (!form) return;
  var err = form.querySelector('[data-lead-err]');
  var hint = document.querySelector('[data-sheet-hint]');
  var phone = form.elements.phone;
  var sheet = document.querySelector('[data-sheet]');
  var hintDefault = hint ? hint.innerHTML : '';

  function digits(v) {
    var d = v.replace(/\D/g, '');
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d && d[0] !== '7') d = '7' + d;
    return d.slice(0, 11);
  }
  function fmt(d) {
    if (!d) return '';
    var s = '+7';
    if (d.length > 1) s += ' (' + d.slice(1, 4);
    if (d.length >= 4) s += ')';
    if (d.length > 4) s += ' ' + d.slice(4, 7);
    if (d.length > 7) s += '-' + d.slice(7, 9);
    if (d.length > 9) s += '-' + d.slice(9, 11);
    return s;
  }
  phone.addEventListener('input', function () {
    var d = digits(phone.value);
    phone.value = fmt(d);
  });

  function showErr(text, field) {
    err.textContent = text;
    err.hidden = false;
    if (field) field.focus();
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(text); });
    }
    return Promise.resolve(legacy(text));
  }
  function legacy(text) {
    try {
      var t = document.createElement('textarea');
      t.value = text;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      form.appendChild(t);
      t.select();
      var ok = document.execCommand('copy');
      t.remove();
      return ok;
    } catch (e) { return false; }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    var name = form.elements.name.value.trim();
    var d = digits(phone.value);
    if (!name) return showErr('Укажите, как к вам обращаться.', form.elements.name);
    if (d.length !== 11) return showErr('Проверьте номер телефона: нужно 11 цифр.', phone);
    if (!form.elements.consent.checked) return showErr('Отметьте согласие на обработку персональных данных.', form.elements.consent);

    var base = window.spMsg || 'Здравствуйте! Хочу записаться на пробную тренировку.';
    var text = base + '\n\nИмя: ' + name + '\nТелефон: ' + fmt(d) + '\n(заявка с сайта)';

    // окно открываем синхронно, пока действует жест пользователя
    var w = window.open(VK_CHAT, '_blank');
    if (w) w.opener = null;
    copy(text).then(function (ok) {
      if (!hint) return;
      if (ok) {
        hint.innerHTML = '<b>Заявка скопирована.</b> В открывшемся чате ВКонтакте вставьте её и нажмите «Отправить».' +
          (w ? '' : ' Если чат не открылся — <a href="' + VK_CHAT + '" target="_blank" rel="noopener">откройте его здесь</a>.');
      } else {
        hint.textContent = 'Скопируйте и отправьте в чат клуба: ' + text;
      }
    });
  });

  if (sheet) sheet.addEventListener('close', function () {
    err.hidden = true;
    if (hint) hint.innerHTML = hintDefault;
  });
})();
