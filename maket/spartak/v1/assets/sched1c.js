/* Живое расписание из 1С:Фитнес клуб для встроенного расписания сайта.
   Тот же запрос, что делает виджет 1С (reservi.ru), — ответ разбираем и отдаём
   в формате, который понимает расписание сайта (window.spSchedule — обещание:
   данные или null, если 1С не ответила; тогда страница покажет сам виджет 1С).
   Подключается в <head> без defer — запрос уходит, пока грузится остальное. */
(function () {
  var API = 'https://reservi.ru/api-fit1c/json/v2/';
  var SALON = '850eace7-d737-416e-8d6e-4938b40fb6d5';
  var ZONE = 'Europe/Moscow'; // Сыктывкар, как в настройках клуба в 1С
  var WAIT = 6000;            // дольше не держим страницу

  // как направления называются на сайте (кнопки «Смотреть в расписании»)
  var NAMES = { 'ягодицы и пресс': 'Ягодицы + пресс', 'фулл боди': 'Full body', 'full body': 'Full body' };

  var dayOf = function (ms) { return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(ms); };
  var weekday = function (date) { // 0 — понедельник
    var p = date.split('-').map(Number);
    return (new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay() + 6) % 7;
  };
  var plus = function (date, n) {
    var p = date.split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n, 12)).toISOString().slice(0, 10);
  };
  var txt = function (el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
  // «Шайнова Екатерина» → «Екатерина Шайнова», как на сайте
  var person = function (s) { var w = s.split(' '); return w.length === 2 ? w[1] + ' ' + w[0] : s; };

  function parse(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var byDate = {};
    [].forEach.call(doc.querySelectorAll('[data-timetable-item][data-id]'), function (a) {
      var opt = {};
      try { opt = JSON.parse(a.getAttribute('data-options') || '{}'); } catch (e) {}
      var when = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d)/.exec(opt.start_date || '');
      var span = /(\d\d:\d\d)\s*-\s*(\d\d:\d\d)/.exec(txt(a.querySelector('.tm-s')));
      var title = txt(a.querySelector('.tit-beidj_rz'));
      if (!when || !title) return;
      var room = txt(a.querySelector('.place-table_res'));
      var coach = [].map.call(a.querySelectorAll('.name-table_res'), txt).filter(Boolean).map(person).join(', ');
      var all = txt(a);
      var left = /Свободно\s*:?\s*(\d+)\s+из\s+(\d+)/.exec(all);
      var mini = /тренаж/i.test(room) || /^ГТЗ/i.test(title);
      (byDate[when[1]] = byDate[when[1]] || []).push({
        id: a.getAttribute('data-id'),
        start: span ? span[1] : when[2],
        end: span ? span[2] : undefined,
        kind: mini ? 'mini' : 'group',
        title: mini ? 'Мини-группа' : (NAMES[title.toLowerCase()] || title),
        coach: coach || 'Тренер клуба',
        room: room,
        free: left ? +left[1] : (/Мест нет/i.test(all) ? 0 : null),
        cap: left ? +left[2] : null
      });
    });
    return byDate;
  }

  function build(answer) {
    var byDate = parse((answer && answer.SLIDER && (answer.SLIDER.BODY || answer.SLIDER.LIST)) || '');
    var today = dayOf(Date.now());
    var count = 0;
    var days = [];
    // семь ближайших дней (как отдаёт 1С), разложенные по дням недели: Пн … Вс
    for (var w = 0; w < 7; w++) {
      var date = plus(today, (w - weekday(today) + 7) % 7);
      var list = (byDate[date] || []).sort(function (a, b) { return a.start.localeCompare(b.start); });
      count += list.length;
      days.push({ date: date, classes: list, live: true });
    }
    if (!count) return null;
    return {
      live: true,
      source: '1С:Фитнес клуб',
      updated: new Date().toISOString(),
      zone: ZONE,
      today: today,
      week: { from: today, to: plus(today, 6) },
      kinds: {
        group: { label: 'Групповые', room: null, trial: 200, single: 500 },
        mini: { label: 'Мини-группа', room: 'Тренажёрный зал', trial: 400, single: 700 }
      },
      days: days
    };
  }

  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var dm = function (date) { var p = date.split('-'); return { d: +p[2], m: MONTHS[+p[1] - 1] }; };
  var plural = function (n, one, few, many) {
    var a = n % 10, b = n % 100;
    return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
  };
  // подписи над и под расписанием (их вызывает бандл, когда данные живые)
  window.spRange = function (e, n) {
    var f = dm(e.week.from), t = dm(e.week.to);
    var span = f.m === t.m ? f.d + '–' + t.d + ' ' + t.m : f.d + ' ' + f.m + ' – ' + t.d + ' ' + t.m;
    return '<b>' + span + '</b>' + n + ' ' + plural(n, 'занятие', 'занятия', 'занятий') + ' на неделю вперёд';
  };
  window.spSrc = function (e) {
    var at = new Intl.DateTimeFormat('ru-RU', { timeZone: ZONE, hour: '2-digit', minute: '2-digit' }).format(new Date(e.updated));
    return 'Расписание приходит из&nbsp;1С клуба автоматически, обновлено в&nbsp;' + at + '. ' +
      'Записаться можно через личный кабинет клуба (телефон и&nbsp;пароль). Впервые у&nbsp;нас — оставьте заявку выше.';
  };

  var body = new URLSearchParams({
    method: 'getFitCalendar', api_key: SALON, lang: 'ru',
    'params[salonId]': '', 'params[calendarType]': 'group', 'params[window_width]': '1440'
  });
  var ask = fetch(API, { method: 'POST', body: body })
    .then(function (r) { if (!r.ok) throw new Error('1С: ' + r.status); return r.json(); })
    .then(build);
  var late = new Promise(function (ok) { setTimeout(function () { ok(null); }, WAIT); });

  window.spSchedule = Promise.race([ask, late]).catch(function () { return null; });
})();
