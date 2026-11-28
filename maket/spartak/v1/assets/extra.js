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
  var msgText = document.querySelector('[data-sheet-msg-text]');
  function preview() {
    if (!msgText) return;
    var name = form.elements.name.value.trim();
    var d = digits(phone.value);
    var base = window.spMsg || 'Здравствуйте! Хочу записаться на пробную тренировку.';
    msgText.textContent = base + '\n\nИмя: ' + (name || '…') + '\nТелефон: ' + (d.length > 1 ? fmt(d) : '…') + '\n(заявка с сайта)';
  }
  form.addEventListener('input', preview);
  if (sheet) new MutationObserver(function () { if (sheet.open) preview(); }).observe(sheet, { attributes: true, attributeFilter: ['open'] });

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

  // Копировать нужно до открытия ВК: как только откроется новая вкладка, страница
  // теряет фокус и браузер запрещает запись в буфер обмена.
  function copyNow(text) {
    var ok = legacy(text); // синхронно, в момент нажатия
    if (navigator.clipboard && window.isSecureContext) {
      try { navigator.clipboard.writeText(text).catch(function () {}); ok = true; } catch (e) {}
    }
    return ok;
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

    var ok = copyNow(text);
    if (msgText) msgText.textContent = text;
    // окно открываем синхронно, пока действует жест пользователя
    var w = window.open(VK_CHAT, '_blank');
    if (w) w.opener = null;
    if (!hint) return;
    var paste = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : 'Ctrl+V';
    hint.innerHTML = ok
      ? '<b>Сообщение скопировано.</b> В чате ВКонтакте нажмите в поле сообщения ' + paste +
        ' (на телефоне — долгое нажатие → «Вставить») и «Отправить».' +
        (w ? '' : ' Если чат не открылся — <a href="' + VK_CHAT + '" target="_blank" rel="noopener">откройте его здесь</a>.')
      : 'Скопировать не получилось — выделите сообщение выше, скопируйте и отправьте в <a href="' + VK_CHAT + '" target="_blank" rel="noopener">чат клуба</a>.';
  });

  if (sheet) sheet.addEventListener('close', function () {
    err.hidden = true;
    if (hint) hint.innerHTML = hintDefault;
  });
})();

/* «Как у нас тренируются»: несколько фото на формат, сменяются каждые 4 с.
   На телефоне панель справа скрыта — копируем фото прямо в строку формата. */
(function () {
  var panel = document.querySelector('[data-fpanel]');
  if (!panel) return;
  var sets = [];
  [].forEach.call(panel.querySelectorAll('[data-fpanel-photo]'), function (fig) {
    var key = fig.getAttribute('data-fpanel-photo');
    var imgs = fig.querySelectorAll('img');
    fig.setAttribute('data-rot', '');
    imgs[0].setAttribute('data-cur', '');
    sets.push({ box: fig, panel: true });

    var row = document.querySelector('[data-frow][data-photo="' + key + '"] .frow__main');
    if (!row) return;
    var pics = document.createElement('div');
    pics.className = 'frow__pics';
    [].forEach.call(imgs, function (im, i) {
      var c = im.cloneNode();
      c.sizes = '92vw';
      if (i === 0) c.setAttribute('data-cur', ''); else c.removeAttribute('data-cur');
      pics.appendChild(c);
    });
    var link = row.querySelector('.frow__link');
    row.insertBefore(pics, link);
    sets.push({ box: pics });
  });

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var seen = new Map();
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
    });
    sets.forEach(function (s) { io.observe(s.box); });
  }

  function step(box) {
    var imgs = box.querySelectorAll('img');
    if (imgs.length < 2) return;
    var cur = box.querySelector('img[data-cur]') || imgs[0];
    var i = [].indexOf.call(imgs, cur);
    cur.removeAttribute('data-cur');
    imgs[(i + 1) % imgs.length].setAttribute('data-cur', '');
  }

  setInterval(function () {
    if (document.hidden) return;
    sets.forEach(function (s) {
      if (seen.size && !seen.get(s.box)) return;
      // в панели листаем только показанный формат, остальные ждут на первом кадре
      if (s.panel && s.box.getAttribute('data-on') !== 'true') return;
      step(s.box);
    });
  }, 4000);
})();

/* Расписание из 1С:Фитнес клуб.
   Занятия приходят из 1С (assets/sched1c.js) и показываются встроенным расписанием сайта.
   Сам виджет 1С в [data-1c-schedule] скрыт: он нужен только для окна брони —
   «Записаться» у занятия нажимает его занятие с тем же id. Если 1С не ответила,
   встроенное расписание прячется и показывается виджет как есть. */
(function () {
  var slot = document.querySelector('[data-1c-schedule]');
  var sec = document.querySelector('[data-sched]');
  if (!slot || !sec) return;

  function fallback() {
    slot.hidden = false;
    sec.setAttribute('data-1c', 'on');
  }
  if (!window.spSchedule) return fallback();
  window.spSchedule.then(function (d) { if (!d) fallback(); }, fallback);

  var item = function (id) {
    return slot.querySelector('[data-timetable-item][data-id="' + id + '"]');
  };
  var pass = false; // повторный клик для запасного пути — его пропускаем к бандлу

  // перехватываем раньше бандла (он открыл бы форму ВК)
  document.addEventListener('click', function (e) {
    if (pass) return;
    var btn = e.target.closest('[data-sched] [data-lesson]');
    // «Впервые? Заявка во ВК» — не 1С, а форма ВК бандла
    if (!btn || btn.hasAttribute('data-vk') || sec.getAttribute('data-1c') === 'on') return;
    var id = btn.getAttribute('data-lesson');
    e.preventDefault();
    e.stopPropagation();
    if (item(id)) return item(id).click();

    // виджет ещё грузится — подождём его до 6 секунд
    btn.setAttribute('aria-busy', 'true');
    var text = btn.textContent;
    btn.textContent = 'Открываем…';
    var t0 = Date.now();
    (function wait() {
      var it = item(id);
      if (it || Date.now() - t0 > 6000) {
        btn.removeAttribute('aria-busy');
        btn.textContent = text;
        if (it) return it.click();
        // окна 1С нет — запасной путь: заявка во ВКонтакте
        pass = true;
        btn.click();
        pass = false;
        return;
      }
      setTimeout(wait, 200);
    })();
  }, true);
})();
