"use strict";
const $ = (s) => document.querySelector(s),
  icon = (n) =>
    '<svg aria-hidden="true"><use href="icons.svg#' + n + '"/></svg>',
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll('"', "&quot;");
const btn = (a, t, c = "", label = "", v = "") =>
  `<button type="button" class="${c}" data-a="${a}" data-v="${v}" title="${label}">${t}</button>`;
document
  .querySelectorAll("i[data-icon]")
  .forEach((i) => (i.outerHTML = icon(i.dataset.icon)));
const pad = (n) => String(n).padStart(2, "0"),
  key = (d) =>
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-"),
  today = () => key(new Date()),
  date = (s) => new Date(s + "T12:00:00"),
  fmt = (d, o) => d.toLocaleDateString("ru", o),
  short = (d) => fmt(d, { day: "numeric", month: "short" }),
  cap = (s) => s[0].toUpperCase() + s.slice(1);
const topics = {
  science: "Наука",
  economics: "Экономика",
  culture: "Культура",
  sport: "Спорт",
  travel: "Путешествия",
};
let timer;
function notice(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 3500);
}
function read(k) {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
}
function write(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    notice("Нет места для сохранения. Проверьте настройки браузера.");
  }
}
const state = read("life1") || {
  name: "",
  birth: "",
  likes: [],
  habits: [],
  actions: {},
  votes: {},
  day: today(),
};
let cache = read("feed1") || {},
  loading = false,
  limit = 6;
const save = () => write("life1", state),
  modal = $("dialog");
function openBox(title, html) {
  $("#caption").textContent = title;
  $("#body").innerHTML = html;
  modal.showModal();
}
function sign(b) {
  const m = +b.slice(5, 7),
    d = +b.slice(8);
  return "Козерог Водолей Рыбы Овен Телец Близнецы Рак Лев Дева Весы Скорпион Стрелец".split(
    " ",
  )[
    (m -
      1 +
      Number(d >= [20, 19, 21, 20, 21, 21, 23, 23, 23, 23, 22, 22][m - 1])) %
      12
  ];
}
function bio(b) {
  if (!b || b < "1900-01-01" || b > today() || key(date(b)) !== b)
    return "Укажите дату с 01.01.1900 по сегодняшний день";
  const age =
    new Date().getFullYear() -
    Number(b.slice(0, 4)) -
    Number(today().slice(5) < b.slice(5));
  return "Возраст · " + age + "   /   " + sign(b);
}
function profile() {
  openBox(
    "Мой профиль",
    `<form id="profile"><label>Имя<input name="username" maxlength="24" required value="${esc(state.name)}" placeholder="Как к вам обращаться?"></label>
<label>Дата рождения<input type="date" name="birth" min="1900-01-01" max="${today()}" required value="${state.birth}"></label>
<p id="bio">${bio(state.birth)}</p><b>Интересы</b><div class="chips">${Object.entries(
      topics,
    )
      .map(
        ([k, t]) =>
          `<label><input type="checkbox" name="likes" value="${k}" ${state.likes.includes(k) ? "checked" : ""}><span>${t}</span></label>`,
      )
      .join("")}</div>
<p>Данные профиля остаются в этом браузере. Для подбора новостей используются только интересы и оценки.</p><button class="primary">Сохранить</button></form>`,
  );
  const f = $("#profile");
  f.birth.oninput = () => ($("#bio").textContent = bio(f.birth.value));
  f.onsubmit = (e) => {
    e.preventDefault();
    if (!f.username.value.trim()) return notice("Введите имя");
    state.name = f.username.value.trim();
    state.birth = f.birth.value;
    state.likes = new FormData(f).getAll("likes");
    modal.close();
    render();
    notice("Профиль сохранён, подборка пересчитана");
  };
}
function calendar(d) {
  const y = d.getFullYear(),
    m = d.getMonth(),
    offset = (new Date(y, m, 1).getDay() + 6) % 7;
  let days = "";
  for (let i = 1 - offset; i <= 42 - offset; i++) {
    const dt = new Date(y, m, i),
      k = key(dt);
    days += btn(
      "pick",
      dt.getDate(),
      [
        dt.getMonth() != m ? "dim" : "",
        k === today() ? "now" : "",
        k === state.day ? "selected" : "",
        state.habits.some((h) => h.days.includes(k)) ? "dot" : "",
      ].join(" "),
      k,
      k,
    );
  }
  $("#calendar").innerHTML =
    `<div class="line"><h2>${cap(fmt(d, { month: "long" }))} ${y}</h2><div class="row">${btn("prev", icon("chevron-left"), "", "Предыдущий месяц") + btn("next", icon("chevron-right"), "", "Следующий месяц")}</div></div><div class="dates">${
      "Пн Вт Ср Чт Пт Сб Вс"
        .split(" ")
        .map((x) => "<small>" + x + "</small>")
        .join("") + days
    }</div>`;
}
function habits() {
  const hs = state.habits,
    n = hs.filter((h) => h.days.includes(state.day)).length;
  $("#habits").innerHTML =
    `<div class="line"><h2>Привычки</h2><div class="row">${btn("history", icon("history"), "", "История") + btn("add", icon("plus"), "green", "Добавить привычку")}</div></div>
<div class="line meta"><span>${short(date(state.day))}</span>Выполнено ${n} из ${hs.length}</div><progress value="${n}" max="${hs.length || 1}"></progress>
<div class="list">${hs.map((h, i) => btn("toggle", icon(["book-open", "footprints", "droplet", "leaf"][i % 4]) + "<span>" + esc(h.name) + "</span><u>" + icon("check") + "</u>", "habit " + (h.days.includes(state.day) ? "done" : ""), "Отметить или отменить", i)).join("") || "<p>Что хочется делать каждый день? Начните с одной небольшой привычки.</p>"}</div>${btn("add", icon("plus") + "Добавить привычку", "link")}`;
}
function historyBox() {
  openBox(
    "История привычек",
    state.habits
      .map(
        (h, i) =>
          `<div class="line"><b>${esc(h.name)}</b>${btn("remove", icon("trash-2"), "", "Удалить привычку", i)}</div><div class="chips">${
            h.days
              .slice()
              .sort()
              .reverse()
              .map((k) =>
                btn(
                  "pick",
                  fmt(date(k), { dateStyle: "medium" }),
                  "soft",
                  k,
                  k,
                ),
              )
              .join("") || "Пока без отметок"
          }</div>`,
      )
      .join("") || "<p>Сначала добавьте привычку.</p>",
  );
}
function add() {
  openBox(
    "Новая привычка",
    '<form id="new"><label>Название<input required maxlength="45" placeholder="Например, читать 20 минут"></label><button class="primary">Добавить</button></form>',
  );
  $("#new").onsubmit = (e) => {
    e.preventDefault();
    const name = $("#new input").value.trim();
    if (
      !name ||
      state.habits.some((h) => h.name.toLowerCase() === name.toLowerCase())
    )
      return notice("Введите новое название");
    state.habits.push({ name, days: [] });
    modal.close();
    render();
    $(".list").scrollTop = 99999;
  };
}
const phrases = [
  "Я могу начать с малого и идти в своём темпе.",
  "Сегодня я оставляю время для себя.",
  "Я замечаю, сколько уже сделано.",
  "Я выбираю одно важное дело и начинаю с него.",
  "Мой день складывается из маленьких решений.",
  "Мне можно сделать паузу и набраться сил.",
  "Я учусь замечать хорошее в мелочах.",
];
const forecasts = [
  "Выделите утро для дела, которое давно откладывали.",
  "В разговоре с другом может родиться интересная идея.",
  "Смена привычного маршрута подарит новые впечатления.",
  "Запишите свои идеи, вечером одна из них может пригодиться.",
  "Время для спокойной прогулки и любимой книги.",
];
const cards = [
  "Солнце · Заметьте маленькую победу",
  "Звезда · Вспомните о давней мечте",
  "Мир · Завершите начатое",
  "Колесница · Выберите направление",
  "Сила · Проявите терпение",
  "Маг · Попробуйте новый подход",
];
function fun() {
  const r = state.actions[state.day] || {};
  $("#fun").innerHTML =
    "<h2>Развлечения</h2><p>" +
    short(date(state.day)) +
    " · Только для развлечения</p>" +
    [
      [
        "forecast",
        "moon-star",
        "Гороскоп",
        state.birth ? sign(state.birth) : "Указать дату рождения",
      ],
      ["card", "layers", "Карта Таро", r.card || "Выбрать · одна на день"],
      [
        "roll",
        "dice-5",
        "Кубик",
        r.roll ? "Выпало " + r.roll : "Бросить · сохраняется последний",
      ],
    ]
      .map(([a, i, t, s]) =>
        btn(
          a,
          icon(i) +
            "<span>" +
            t +
            "<small>" +
            esc(s) +
            "</small></span>" +
            icon("chevron-right"),
          "game " + a,
        ),
      )
      .join("");
}
function game(a, v) {
  if (a === "forecast" && !state.birth) return profile();
  const r = (state.actions[state.day] ??= {});
  const header =
    "<p>" + short(date(state.day)) + " · Только для развлечения</p>";
  if (a === "forecast")
    return openBox(
      "Гороскоп · " + sign(state.birth),
      header +
        "<h3>" +
        forecasts[
          (700000 +
            Math.floor(date(state.day) / 86400000) +
            sign(state.birth).charCodeAt(0)) %
            5
        ] +
        "</h3>",
    );
  if (a === "draw" && !r.card) {
    r.card =
      cards[
        (Math.floor(Math.random() * cards.length) + Number(v)) % cards.length
      ];
    save();
    fun();
  }
  if (a === "roll") {
    r.roll = 1 + Math.floor(Math.random() * 6);
    save();
    fun();
    return openBox(
      "Кубик",
      header +
        '<div class="dice">' +
        String.fromCodePoint(9855 + r.roll) +
        "</div><h3>Выпало " +
        r.roll +
        "</h3><p>Бросков сколько угодно. Для дня сохраняется последний результат.</p>" +
        btn("roll", "Бросить ещё", "primary"),
    );
  }
  openBox(
    "Карта Таро",
    header +
      (r.card
        ? "<h3>" + r.card + "</h3>"
        : '<div class="row">' +
          [0, 1, 2]
            .map((i) =>
              btn("draw", icon("sparkles"), "back", "Карта " + (i + 1), i),
            )
            .join("") +
          "</div>") +
      "<p>Выберите одну из трёх карт. На каждую дату доступна одна карта, повторный просмотр её не меняет.</p>",
  );
}
const signed = (n) => (n > 0 ? "+" + n : String(n));
function score(k) {
  const raw = Object.values(state.votes)
    .filter((v) => v.topic === k)
    .reduce((s, v) => s + v.value, 0);
  const interest = state.likes.includes(k) ? 4 : 0,
    reactions = Math.min(6, Math.max(-6, 2 * raw));
  return { interest, reactions, total: interest + reactions };
}
function tune() {
  openBox(
    "Как собрана лента",
    "<p>Интерес из профиля даёт теме +4. Оценки меняют вес всей темы на +2 или −2, в пределах от −6 до +6. При равенстве выше свежие статьи. Повторный клик снимает оценку.</p>" +
      Object.entries(topics)
        .map(([k, t]) => {
          const s = score(k);
          return (
            '<p class="line"><b>' +
            t +
            "</b> " +
            s.interest +
            " за интерес, " +
            signed(s.reactions) +
            " за оценки = " +
            s.total +
            "</p>"
          );
        })
        .join("") +
      btn("profile", "Изменить интересы", "primary") +
      btn(
        "reset",
        "Сбросить оценки (" + Object.keys(state.votes).length + ")",
        "link",
      ),
  );
}
let articles = [];
function feed() {
  const groups = Object.keys(topics),
    errors = groups.filter((k) => cache[k]?.failed || !cache[k]);
  articles = [
    ...new Map(
      groups.flatMap((k) => cache[k]?.rows || []).map((r) => [r.url, r]),
    ).values(),
  ].sort(
    (a, b) => score(b.topic).total - score(a.topic).total || b.date - a.date,
  );
  const stamps = groups.map((k) => cache[k]?.updated).filter(Boolean);
  const status = loading
    ? "Обновляем новости…"
    : (errors.length
        ? "Источник недоступен · " +
          errors.map((k) => topics[k]).join(", ") +
          ". "
        : "") +
      (stamps.length
        ? "Данные от " +
          new Date(Math.min(...stamps) * 1000).toLocaleString("ru", {
            dateStyle: "short",
            timeStyle: "short",
          })
        : "");
  $("#feed").innerHTML =
    "<small>" +
    status +
    "</small>" +
    (articles.length
      ? articles
          .slice(0, limit)
          .map(({ topic: k, title, url, date: ts }, i) => {
            const s = score(k),
              vote = state.votes[url]?.value;
            return `<article><div class="row"><strong class="${k}">${topics[k]}</strong><small>Лента.ру · ${short(new Date(ts * 1000))}</small></div>
<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ${icon("arrow-up-right")}</a>
<div class="line"><small>${s.interest ? "Ваш интерес +4" : "Базовый вес 0"} · Оценки ${signed(s.reactions)} · Итого ${s.total}</small><div class="row">${btn("up", icon("thumbs-up"), vote === 1 ? "green" : "", "Интересно", i) + btn("down", icon("thumbs-down"), vote === -1 ? "green" : "", "Не интересно", i)}</div></div></article>`;
          })
          .join("") +
        (limit < articles.length ? btn("more", "Показать ещё", "soft") : "")
      : loading
        ? "<progress></progress>"
        : "<p>Новостей пока нет. Попробуйте обновить ленту позже.</p>");
}
async function reload() {
  if (loading) return;
  loading = true;
  feed();
  try {
    const response = await fetch("/api/news", {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error();
    const data = await response.json();
    for (const k in topics) {
      if (data[k].failed && cache[k]?.updated && !data[k].updated)
        cache[k].failed = true;
      else cache[k] = data[k];
    }
    write("feed1", cache);
  } catch {
    Object.values(cache).forEach((c) => (c.failed = true));
  } finally {
    loading = false;
    feed();
  }
}
function render() {
  save();
  const d = date(state.day);
  $("#account").innerHTML =
    icon("user-round") +
    esc(state.name || "Создать профиль") +
    icon("chevron-down");
  $("#greet").textContent = state.name
    ? "Привет, " + state.name + "!"
    : "Мой день";
  $("#day").innerHTML =
    icon("calendar-days") +
    cap(fmt(d, { weekday: "long", day: "numeric", month: "long" })) +
    (state.day === today() ? "" : " · Сегодня ↩");
  $("#phrase").textContent = phrases[(Math.floor(d / 86400000) + 700000) % 7];
  calendar(d);
  habits();
  fun();
  feed();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("button[data-a]");
  if (!el) return;
  const { a, v } = el.dataset;
  switch (a) {
    case "close":
      return modal.close();
    case "home":
    case "news":
    case "fun":
      document
        .querySelectorAll("nav button")
        .forEach((x) => x.classList.toggle("active", x === el));
      if (a === "home") window.scrollTo(0, 0);
      else $("#" + a).scrollIntoView();
      return;
    case "profile":
      return profile();
    case "add":
      return add();
    case "history":
      return historyBox();
    case "remove":
      if (!confirm("Удалить привычку и её историю?")) return;
      state.habits.splice(+v, 1);
      render();
      return historyBox();
    case "today":
      state.day = today();
      break;
    case "pick":
      state.day = v;
      modal.close();
      break;
    case "prev":
    case "next": {
      const d = date(state.day);
      d.setMonth(d.getMonth() + (a === "prev" ? -1 : 1), 1);
      if (d.getFullYear() >= 1900 && d.getFullYear() < 9999) state.day = key(d);
      break;
    }
    case "toggle": {
      const days = state.habits[v].days,
        i = days.indexOf(state.day);
      if (i < 0) days.push(state.day);
      else days.splice(i, 1);
      break;
    }
    case "tune":
      return tune();
    case "reload":
      return reload();
    case "more":
      limit += 6;
      return feed();
    case "reset":
      state.votes = {};
      save();
      feed();
      notice("Оценки сброшены. Интересы сохранены.");
      return tune();
    case "up":
    case "down": {
      const { url, topic } = articles[v],
        value = a === "up" ? 1 : -1;
      if (state.votes[url]?.value === value) delete state.votes[url];
      else state.votes[url] = { topic, value };
      save();
      feed();
      notice(topics[topic] + " · Новый вес темы " + signed(score(topic).total));
      return;
    }
    default:
      return game(a, v);
  }
  render();
});
render();
reload();
