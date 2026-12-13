// 일정관리 3판 : 달력 대시보드 · 학기별 시간표 · 시간표 임시 변경 · 학사일정 · 공부 관리 · 용돈 · 공개 일정 + 로그인 · 밝기 선택
// 웹 앱 주소 하나(config.js 의 SCHEDULE_API)에서 읽고, 바뀐 내용을 보낸다.
(function () {
  const API = window.SCHEDULE_API;
  const $ = function (id) { return document.getElementById(id); };
  const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  const TT_DAYS = ["월", "화", "수", "목", "금"];
  const BASE_SEM = "기본";
  const KEY_STORE = "study_key";

  let today = "";
  let items = [];
  let timetable = [];
  let semesters = [];
  let changes = [];
  let money = [];
  let settings = { weekGoal: 600, monthBudget: 0 };
  let authed = true;     // 전부 보고 쓸 수 있는지
  let locked = false;    // 저장 창구에 비밀번호가 켜져 있는지
  let month = "";        // 달력 · 용돈 탭에 보이는 달 (YYYY-MM)
  let openDay = "";      // 상세 창에 열린 날짜
  let ttCell = null;     // 고치는 시간표 칸 { day, period }
  let ttSem = "";        // 시간표 탭에서 보는 학기
  let ttPicked = false;  // 사용자가 학기를 직접 골랐는지(안 골랐으면 늘 오늘 학기)

  // ---------- 작은 도구 ----------
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text; // 글자로만 넣는다(남이 넣은 내용이 코드로 실행되지 않게)
    return node;
  }
  function toDate(s) { return new Date(s + "T00:00:00"); }
  function ymd(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(s, n) { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); }
  function diffDays(a, b) { return Math.round((toDate(b) - toDate(a)) / 86400000); }
  function weekStart(s) { const d = toDate(s); return addDays(s, -((d.getDay() + 6) % 7)); } // 월요일
  function dayName(s) { return WEEK[toDate(s).getDay()]; }
  function md(s) { return Number(s.slice(5, 7)) + "/" + Number(s.slice(8)); }
  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
  function hm(min) {
    min = Math.round(min || 0);
    const h = Math.floor(min / 60), m = min % 60;
    return h ? h + "시간" + (m ? " " + m + "분" : "") : m + "분";
  }
  function dday(s) { const n = diffDays(today, s); return n === 0 ? "D-day" : n > 0 ? "D-" + n : "D+" + -n; }
  function status(text, isError) {
    $("status").textContent = text;
    $("status").className = "status" + (isError ? " err" : "");
  }
  function studyMinutes(it) { return it.kind === "공부" && it.done ? Number(it.minutes) || 0 : 0; }
  function covers(it, d) { return it.endDate ? it.date <= d && d <= it.endDate : it.date === d; }
  function getKey() { try { return localStorage.getItem(KEY_STORE) || ""; } catch (e) { return ""; } }
  function setKey(k) { try { if (k) localStorage.setItem(KEY_STORE, k); else localStorage.removeItem(KEY_STORE); } catch (e) {} }

  async function post(body) {
    // 글자 그대로 보내야(text/plain) 브라우저가 미리 확인 요청을 하지 않아 앱스 스크립트가 받는다
    const res = await fetch(API, { method: "POST", body: JSON.stringify(body) });
    return res.json();
  }
  async function send(body) {
    const key = getKey();
    const data = await post(key ? Object.assign({ key: key }, body) : body);
    if (!data.ok) {
      if (data.auth === false && locked) { setKey(""); load(); }
      throw new Error(data.error || "요청 실패");
    }
    return data;
  }

  // ---------- 불러오기 ----------
  async function load(done) {
    if (!API) { status("config.js 에 웹 앱 주소가 비어 있음", true); return; }
    status("불러오는 중");
    try {
      let data = null;
      let note = "";
      const key = getKey();
      if (key) {
        data = await post({ action: "read", key: key });
        if (!data.ok) {
          note = data.error || "로그인 실패";
          if (!/막힘/.test(note)) setKey("");
          data = null;
        }
      }
      if (!data) data = await (await fetch(API)).json();
      if (!data.ok) throw new Error(data.error || "읽기 실패");
      today = data.today || ymd(new Date());
      authed = data.auth !== false;
      locked = !!data.locked;
      items = data.items || [];
      timetable = data.timetable || [];
      semesters = data.semesters || [];
      changes = data.changes || [];
      money = data.money || [];
      settings = Object.assign({ weekGoal: 600, monthBudget: 0 }, data.settings || {});
      if (!month) month = today.slice(0, 7);
      if (!ttPicked || (ttSem !== BASE_SEM && !semesters.some(function (s) { return s.name === ttSem; }))) ttSem = semFor(today);
      $("today").textContent = "오늘 " + today + " (" + dayName(today) + ")";
      applyAuth();
      renderAll();
      if (note) status(note + " · 공개 일정만 표시", true);
      else status((done ? done + " · " : "") + (authed ? "일정 " + items.length + "건" : "공개 일정 " + items.length + "건"));
    } catch (err) {
      status("불러오기 실패 : " + err.message, true);
    }
  }

  function applyAuth() {
    document.body.classList.toggle("public", !authed);
    $("loginBtn").hidden = !(locked && !authed);
    $("logoutBtn").hidden = !(locked && authed && getKey());
    if (!authed) selectTab("cal");
  }

  function renderAll() {
    renderCalendar();
    if (authed) {
      renderStats();
      renderTimetable();
      renderChanges();
      renderStudy();
      renderMoney();
      renderSubjects();
    }
    if (openDay && $("dayDlg").open) renderDay(openDay);
  }

  // ---------- 위쪽 요약 4칸 ----------
  function renderStats() {
    const todays = items.filter(function (x) { return x.date === today && x.kind !== "학사"; });
    const left = todays.filter(function (x) { return !x.done; }).length;
    $("sToday").textContent = left + "개";
    $("sTodaySub").textContent = todays.length ? "전체 " + todays.length + "개 중 남은 것" : "오늘 일정 없음";

    const ws = weekStart(today), we = addDays(ws, 6);
    const week = items.filter(function (x) { return x.date >= ws && x.date <= we; })
      .reduce(function (s, x) { return s + studyMinutes(x); }, 0);
    const goal = Number(settings.weekGoal) || 0;
    $("sWeek").textContent = hm(week);
    $("sWeekBar").style.width = (goal ? Math.min(100, (week / goal) * 100) : 0) + "%";

    let streak = 0;
    let day = studiedOn(today) ? today : addDays(today, -1); // 오늘 아직 안 했으면 어제부터 센다
    while (studiedOn(day)) { streak++; day = addDays(day, -1); }
    $("sStreak").textContent = streak + "일";
    $("sStreakSub").textContent = studiedOn(today) ? "오늘 공부 완료" : streak ? "오늘도 이어 가기" : "완료한 공부가 쌓이면 시작";

    const exam = items.filter(function (x) { return x.kind === "시험" && x.date >= today && !x.done; })[0];
    $("sExam").textContent = exam ? dday(exam.date) : "-";
    $("sExamSub").textContent = exam ? exam.title : "예정된 시험 없음";
  }
  function studiedOn(s) {
    return items.some(function (x) { return x.date === s && x.kind === "공부" && x.done; });
  }

  // ---------- 시간표 계산 (학기 · 임시 변경) ----------
  function semFor(d) {
    const s = semesters.filter(function (x) { return x.start <= d && d <= x.end; })[0];
    return s ? s.name : BASE_SEM;
  }
  /** 그날 수업 : { sem, whole(하루 전체 변경 글자), list:[{period, subject, changed}] } */
  function classesOn(d) {
    const sem = semFor(d), w = dayName(d);
    const ch = changes.filter(function (x) { return x.date === d; });
    const whole = ch.filter(function (x) { return x.period === ""; })[0];
    const map = {};
    timetable.filter(function (x) { return x.semester === sem && x.day === w; })
      .forEach(function (x) { map[x.period] = { period: x.period, subject: x.subject, changed: false }; });
    ch.filter(function (x) { return x.period !== ""; })
      .forEach(function (x) { map[x.period] = { period: x.period, subject: x.text, changed: true }; });
    const list = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.period - b.period; });
    return { sem: sem, whole: whole ? whole.text : "", list: whole ? [] : list, changed: ch.length > 0 };
  }

  // ---------- 달력 ----------
  function renderCalendar() {
    const first = toDate(month + "-01");
    $("monthTitle").textContent = first.getFullYear() + "년 " + (first.getMonth() + 1) + "월";
    const grid = $("calGrid");
    grid.replaceChildren();
    const start = addDays(month + "-01", -first.getDay());
    const spend = {};
    if (authed) money.forEach(function (m) { if (m.type === "지출") spend[m.date] = (spend[m.date] || 0) + m.amount; });

    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      if (i === 35 && d.slice(0, 7) !== month) break; // 6째 줄이 다음 달뿐이면 생략
      const spans = items.filter(function (x) { return x.endDate && covers(x, d); });
      const list = spans.concat(items.filter(function (x) { return !x.endDate && x.date === d; }));
      const cell = el("button", "cal-cell");
      cell.type = "button";
      if (d.slice(0, 7) !== month) cell.classList.add("other");
      if (d === today) cell.classList.add("today");
      const w = toDate(d).getDay();
      if (w === 0) cell.classList.add("sun");
      if (w === 6) cell.classList.add("sat");
      const top = el("span", "cell-top");
      top.append(el("span", "num", String(toDate(d).getDate())));
      const hasChange = authed && changes.some(function (x) { return x.date === d; });
      if (hasChange) top.append(el("b", "chg", "변경"));
      cell.append(top);
      const box = el("span", "evs");
      list.slice(0, 3).forEach(function (x) {
        const ev = el("span", "ev k-" + x.kind + (x.done ? " done" : ""));
        if (x.endDate) {
          ev.classList.add("span");
          if (d === x.date) ev.classList.add("s-start");
          if (d === x.endDate) ev.classList.add("s-end");
          ev.textContent = d === x.date || w === 0 ? x.title : " "; // 띠는 첫날 · 일요일에만 제목
        } else {
          ev.textContent = x.title;
        }
        box.append(ev);
      });
      if (list.length > 3) box.append(el("span", "more", "+" + (list.length - 3)));
      cell.append(box);
      if (spend[d]) cell.append(el("span", "money", "-" + spend[d].toLocaleString("ko-KR")));
      cell.setAttribute("aria-label", d + " 일정 " + list.length + "개" + (hasChange ? ", 시간표 변경" : "") + (spend[d] ? ", 지출 " + won(spend[d]) : ""));
      cell.addEventListener("click", function () { showDay(d); });
      grid.append(cell);
    }
  }
  function moveMonth(n) {
    const d = toDate(month + "-01");
    d.setMonth(d.getMonth() + n);
    month = ymd(d).slice(0, 7);
    renderCalendar();
    if (authed) renderMoney();
  }

  // ---------- 날짜 상세 창 ----------
  function showDay(d) {
    openDay = d;
    renderDay(d);
    if (!$("dayDlg").open) $("dayDlg").showModal();
  }
  function renderDay(d) {
    $("dayTitle").textContent = (d === today ? "오늘 · " : "") + d + " (" + dayName(d) + ")";
    const tt = $("dayTT");
    tt.replaceChildren();
    if (authed) {
      const c = classesOn(d);
      if (c.whole || c.list.length) {
        tt.append(el("span", "chips-k", c.sem === BASE_SEM ? "시간표" : c.sem));
        if (c.whole) tt.append(el("span", "chip changed", "하루 전체 변경 · " + c.whole));
        c.list.forEach(function (x) { tt.append(el("span", "chip" + (x.changed ? " changed" : ""), x.period + "교시 " + x.subject)); });
      }
    }
    const box = $("dayItems");
    box.replaceChildren();
    const list = items.filter(function (x) { return covers(x, d); });
    if (!list.length) box.append(el("p", "empty", authed ? "이 날짜의 일정 없음" : "이 날짜의 공개 일정 없음"));
    list.forEach(function (it) { box.append(itemRow(it)); });

    const mb = $("dayMoney");
    mb.replaceChildren();
    const ms = authed ? money.filter(function (m) { return m.date === d; }) : [];
    if (ms.length) {
      mb.append(el("h3", "sec-k", "용돈"));
      ms.forEach(function (m) { mb.append(moneyRow(m)); });
    }
  }
  function itemRow(it) {
    const row = el("div", "item" + (it.done ? " done" : "") + (authed ? "" : " ro"));
    const body = el("div", "body");
    const name = el("div", "name");
    name.append(el("span", "kind k-" + it.kind, it.kind), document.createTextNode(" " + it.title));
    body.append(name);
    const meta = [];
    if (it.endDate) meta.push(md(it.date) + " ~ " + md(it.endDate));
    else meta.push(it.time || "시간 없음");
    if (it.subject) meta.push(it.subject);
    if (authed) {
      if (it.minutes != null) meta.push(hm(it.minutes) + (it.done ? "" : " 계획"));
      meta.push(it.via === "채팅" ? "채팅 등록" : "앱 등록");
    }
    body.append(el("div", "meta", meta.join(" · ")));
    if (it.memo) body.append(el("div", "memo", it.memo));
    if (!authed) {
      row.append(el("span", "dot k-" + it.kind), body);
      return row;
    }

    const check = el("input");
    check.type = "checkbox";
    check.checked = it.done;
    check.setAttribute("aria-label", it.title + " 완료 표시");
    let mins = null;
    if (it.kind === "공부") {
      mins = el("input", "mins");
      mins.type = "number"; mins.min = "0"; mins.max = "1440"; mins.step = "5";
      mins.value = it.minutes != null ? it.minutes : "";
      mins.placeholder = "분";
      mins.setAttribute("aria-label", it.title + " 공부한 시간(분)");
      mins.title = "실제로 공부한 시간(분) — 완료 체크할 때 함께 저장";
    }
    check.addEventListener("change", async function () {
      check.disabled = true;
      const b = { action: "done", id: it.id, done: check.checked };
      if (mins && mins.value !== "") b.minutes = Number(mins.value);
      try {
        await send(b);
        await load(check.checked ? "완료 저장" : "완료 취소");
      } catch (err) {
        check.checked = !check.checked;
        check.disabled = false;
        status("저장 실패 : " + err.message, true);
      }
    });
    const pub = el("button", "ghost pub" + (it.public ? " on" : ""), it.public ? "공개" : "비공개");
    pub.type = "button";
    pub.title = "포트폴리오(로그인 전 화면)에 보일지 바꾸기";
    pub.addEventListener("click", async function () {
      pub.disabled = true;
      try { await send({ action: "public", id: it.id, public: !it.public }); await load(it.public ? "비공개로 바꿈" : "공개로 바꿈"); }
      catch (err) { pub.disabled = false; status("바꾸기 실패 : " + err.message, true); }
    });
    const del = el("button", "ghost icon del", "×");
    del.type = "button";
    del.setAttribute("aria-label", it.title + " 삭제");
    del.addEventListener("click", async function () {
      if (!confirm("'" + it.title + "' 일정을 지울까? (시트에서도 지워짐)")) return;
      try { await send({ action: "remove", id: it.id }); await load("삭제 완료"); }
      catch (err) { status("삭제 실패 : " + err.message, true); }
    });
    row.append(check, body);
    if (mins) row.append(mins);
    row.append(pub, del);
    return row;
  }

  // ---------- 일정 추가 창 ----------
  function openAdd(date) {
    $("addForm").reset();
    $("date").value = date || today;
    toggleKind();
    $("addDlg").showModal();
    $("title").focus();
  }
  function toggleKind() {
    const k = $("kind").value;
    $("subjectWrap").hidden = k === "일정" || k === "학사";
    $("minutesWrap").hidden = k !== "공부";
    $("endWrap").hidden = k !== "학사" && k !== "일정";
    $("timeWrap").hidden = k === "학사";
  }
  $("kind").addEventListener("change", toggleKind);
  $("addForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const k = $("kind").value;
    const end = $("endWrap").hidden ? "" : $("endDate").value;
    if (end && end < $("date").value) { status("끝나는 날이 시작 날짜보다 앞", true); return; }
    $("addBtn").disabled = true;
    try {
      await send({
        action: "add",
        title: $("title").value,
        date: $("date").value,
        endDate: end,
        time: $("timeWrap").hidden ? "" : $("time").value,
        kind: k,
        subject: $("subjectWrap").hidden ? "" : $("subject").value,
        minutes: k === "공부" ? $("minutes").value : "",
        memo: $("memo").value,
        public: $("isPublic").checked,
        via: "앱"
      });
      const d = $("date").value;
      $("addDlg").close();
      month = d.slice(0, 7);
      await load("등록 완료");
    } catch (err) {
      status("등록 실패 : " + err.message, true);
    } finally {
      $("addBtn").disabled = false;
    }
  });

  // ---------- 시간표 ----------
  function renderTimetable() {
    const sel = $("semSel");
    sel.replaceChildren();
    [{ name: BASE_SEM }].concat(semesters).forEach(function (s) {
      const o = el("option", "", s.name === BASE_SEM ? "기본 시간표" : s.name);
      o.value = s.name;
      sel.append(o);
    });
    sel.value = ttSem;
    const cur = semesters.filter(function (s) { return s.name === ttSem; })[0];
    $("semRange").textContent = cur ? md(cur.start) + " ~ " + md(cur.end) + (semFor(today) === ttSem ? " · 지금 학기" : "")
      : "학기 기간 밖의 날짜에 쓰임" + (semFor(today) === BASE_SEM ? " · 지금 적용 중" : "");

    const rows = timetable.filter(function (x) { return x.semester === ttSem; });
    const max = Math.max(7, rows.reduce(function (m, x) { return Math.max(m, x.period); }, 0));
    const table = $("ttTable");
    table.replaceChildren();
    const head = el("tr");
    head.append(el("th", "", ""));
    const todayName = today && semFor(today) === ttSem ? dayName(today) : "";
    TT_DAYS.forEach(function (d) { head.append(el("th", d === todayName ? "is-today" : "", d)); });
    table.append(head);
    for (let p = 1; p <= max; p++) {
      const tr = el("tr");
      tr.append(el("th", "", p + "교시"));
      TT_DAYS.forEach(function (d) {
        const hit = rows.filter(function (x) { return x.day === d && x.period === p; })[0];
        const td = el("td", d === todayName ? "is-today" : "");
        const b = el("button", "tt-cell" + (hit ? " has" : ""), hit ? hit.subject : "+");
        b.type = "button";
        b.setAttribute("aria-label", d + "요일 " + p + "교시 " + (hit ? hit.subject : "비어 있음"));
        b.addEventListener("click", function () {
          ttCell = { day: d, period: p };
          $("ttTitle").textContent = (ttSem === BASE_SEM ? "" : ttSem + " · ") + d + "요일 " + p + "교시";
          $("ttSubject").value = hit ? hit.subject : "";
          $("ttDlg").showModal();
          $("ttSubject").focus();
        });
        td.append(b);
        tr.append(td);
      });
      table.append(tr);
    }
  }
  async function saveTT(subject) {
    $("ttSave").disabled = true;
    try {
      const data = await send({ action: "timetable", semester: ttSem, day: ttCell.day, period: ttCell.period, subject: subject });
      timetable = data.timetable || timetable;
      $("ttDlg").close();
      renderTimetable();
      renderSubjects();
      status("시간표 저장");
    } catch (err) {
      status("시간표 저장 실패 : " + err.message, true);
    } finally {
      $("ttSave").disabled = false;
    }
  }
  $("ttForm").addEventListener("submit", function (e) { e.preventDefault(); saveTT($("ttSubject").value.trim()); });
  $("ttClear").addEventListener("click", function () { saveTT(""); });
  $("semSel").addEventListener("change", function () { ttSem = $("semSel").value; ttPicked = true; renderTimetable(); });

  // 학기 관리
  function renderSemList() {
    const ul = $("semList");
    ul.replaceChildren();
    if (!semesters.length) ul.append(el("li", "empty", "등록한 학기 없음 · 지금은 '기본' 시간표 하나"));
    semesters.forEach(function (s) {
      const li = el("li", "line-row");
      li.append(el("span", "t", s.name + " · " + s.start + " ~ " + s.end));
      const edit = el("button", "ghost small", "고치기");
      edit.type = "button";
      edit.addEventListener("click", function () { $("semName").value = s.name; $("semStart").value = s.start; $("semEnd").value = s.end; });
      const del = el("button", "ghost icon del", "×");
      del.type = "button";
      del.setAttribute("aria-label", s.name + " 삭제");
      del.addEventListener("click", async function () {
        if (!confirm("'" + s.name + "' 학기와 그 학기 시간표를 지울까?")) return;
        try { await send({ action: "semester", name: s.name, remove: true }); await load("학기 삭제"); renderSemList(); }
        catch (err) { status("학기 삭제 실패 : " + err.message, true); }
      });
      li.append(edit, del);
      ul.append(li);
    });
  }
  $("openSem").addEventListener("click", function () { $("semForm").reset(); renderSemList(); $("semDlg").showModal(); });
  $("semForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    $("semBtn").disabled = true;
    try {
      const name = $("semName").value.trim();
      await send({ action: "semester", name: name, start: $("semStart").value, end: $("semEnd").value });
      ttSem = name;
      ttPicked = true;
      $("semForm").reset();
      await load("학기 저장");
      renderSemList();
    } catch (err) {
      status("학기 저장 실패 : " + err.message, true);
    } finally {
      $("semBtn").disabled = false;
    }
  });

  // 임시 변경
  function renderChanges() {
    const ul = $("chList");
    ul.replaceChildren();
    const from = weekStart(today);
    const list = changes.filter(function (x) { return x.date >= from; });
    const past = changes.length - list.length;
    if (!list.length) ul.append(el("li", "empty", "이번 주부터 등록된 변경 없음"));
    list.forEach(function (x) {
      const li = el("li", "line-row" + (x.date === today ? " is-today" : ""));
      li.append(el("span", "dd", md(x.date) + " (" + dayName(x.date) + ")"));
      li.append(el("span", "t", (x.period === "" ? "하루 전체" : x.period + "교시") + " · " + x.text));
      const del = el("button", "ghost icon del", "×");
      del.type = "button";
      del.setAttribute("aria-label", x.date + " 변경 삭제");
      del.addEventListener("click", async function () {
        try { const data = await send({ action: "ttchange_remove", ids: [x.id] }); changes = data.changes || changes; renderChanges(); renderCalendar(); status("변경 삭제"); }
        catch (err) { status("삭제 실패 : " + err.message, true); }
      });
      li.append(del);
      ul.append(li);
    });
    if (past) ul.append(el("li", "s", "지난 변경 " + past + "건은 달력 상세에서 확인"));
  }
  (function () {
    const sel = $("chPeriod");
    for (let p = 1; p <= 8; p++) { const o = el("option", "", p + "교시"); o.value = String(p); sel.append(o); }
  })();
  $("chFrom").addEventListener("change", function () { if (!$("chTo").value || $("chTo").value < $("chFrom").value) $("chTo").value = $("chFrom").value; });
  $("chForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const from = $("chFrom").value, to = $("chTo").value || from;
    if (to < from) { status("종료일이 시작일보다 앞", true); return; }
    let days = Array.prototype.map.call(document.querySelectorAll("#chForm .days input:checked"), function (c) { return c.value; });
    if (!days.length) days = WEEK.slice();
    $("chBtn").disabled = true;
    try {
      const data = await send({ action: "ttchange", from: from, to: to, days: days, period: $("chPeriod").value, text: $("chText").value });
      changes = data.changes || changes;
      $("chText").value = "";
      document.querySelectorAll("#chForm .days input").forEach(function (c) { c.checked = false; });
      renderChanges();
      renderCalendar();
      status("시간표 변경 " + data.count + "일 등록");
    } catch (err) {
      status("변경 등록 실패 : " + err.message, true);
    } finally {
      $("chBtn").disabled = false;
    }
  });

  // ---------- 공부 관리 ----------
  function renderStudy() {
    const ws = weekStart(today), we = addDays(ws, 6);
    const goal = Number(settings.weekGoal) || 0;
    const weekItems = items.filter(function (x) { return x.date >= ws && x.date <= we; });
    const week = weekItems.reduce(function (s, x) { return s + studyMinutes(x); }, 0);
    if (document.activeElement !== $("goalHours")) $("goalHours").value = goal ? Math.round((goal / 60) * 2) / 2 : "";
    $("goalBar").style.width = (goal ? Math.min(100, (week / goal) * 100) : 0) + "%";
    const planned = weekItems.filter(function (x) { return x.kind === "공부" && !x.done; })
      .reduce(function (s, x) { return s + (Number(x.minutes) || 0); }, 0);
    $("goalText").textContent = ws.slice(5) + " ~ " + we.slice(5) + " · 완료 " + hm(week) +
      (goal ? " / 목표 " + hm(goal) + " (" + Math.round((week / goal) * 100) + "%)" : "") +
      (planned ? " · 남은 계획 " + hm(planned) : "");

    const bySub = {};
    weekItems.forEach(function (x) {
      const m = studyMinutes(x);
      if (m) { const k = subjectOf(x); bySub[k] = (bySub[k] || 0) + m; }
    });
    hbars($("subjectBars"), bySub, hm, "이번 주 완료한 공부 없음 · 공부 일정을 완료 체크하면 쌓임");

    const vb = $("dayBars");
    vb.replaceChildren();
    const days = [];
    for (let i = 6; i >= 0; i--) days.push(addDays(today, -i));
    const mins = days.map(function (d) {
      return items.filter(function (x) { return x.date === d; }).reduce(function (s, x) { return s + studyMinutes(x); }, 0);
    });
    const vmax = Math.max.apply(null, mins.concat([60]));
    days.forEach(function (d, i) {
      const col = el("div", "vbar" + (d === today ? " is-today" : ""));
      col.append(el("span", "val", mins[i] ? String(mins[i]) : ""));
      const track = el("span", "track");
      const fill = el("i");
      fill.style.height = (mins[i] / vmax) * 100 + "%";
      track.append(fill);
      col.append(track, el("span", "lab", dayName(d)));
      col.title = d + " · " + hm(mins[i]);
      vb.append(col);
    });

    fillList($("upcoming"), items.filter(function (x) {
      return (x.kind === "시험" || x.kind === "과제") && !x.done && x.date >= today && x.date <= addDays(today, 30);
    }), "30일 안에 시험 · 과제 없음", true);
    fillList($("overdue"), items.filter(function (x) {
      return (x.kind === "공부" || x.kind === "과제") && !x.done && x.date < today;
    }).reverse(), "밀린 것 없음", false);
  }
  function hbars(box, data, fmt, emptyText) {
    const keys = Object.keys(data).sort(function (a, b) { return data[b] - data[a]; });
    const top = keys.length ? data[keys[0]] : 0;
    box.replaceChildren();
    if (!keys.length) box.append(el("p", "empty", emptyText));
    keys.forEach(function (s) {
      const row = el("div", "hbar");
      row.append(el("span", "lab", s));
      const track = el("span", "track");
      const fill = el("i");
      fill.style.width = (data[s] / top) * 100 + "%";
      track.append(fill);
      row.append(track, el("span", "val", fmt(data[s])));
      box.append(row);
    });
  }
  // 과목 칸이 비어 있으면 제목에 들어 있는 과목 이름(시간표 · 다른 일정에서 쓴 것)으로 짐작
  function subjectOf(it) {
    if (it.subject) return it.subject;
    const known = knownSubjects().sort(function (a, b) { return b.length - a.length; });
    for (let i = 0; i < known.length; i++) if (it.title.indexOf(known[i]) >= 0) return known[i];
    return "기타";
  }
  function knownSubjects() {
    const set = {};
    timetable.forEach(function (x) { set[x.subject] = 1; });
    items.forEach(function (x) { if (x.subject) set[x.subject] = 1; });
    return Object.keys(set);
  }
  function fillList(ul, list, emptyText, ahead) {
    ul.replaceChildren();
    if (!list.length) { ul.append(el("li", "empty", emptyText)); return; }
    list.slice(0, 6).forEach(function (x) {
      const li = el("li");
      const b = el("button", "link-row");
      b.type = "button";
      b.append(el("span", "dd" + (ahead && diffDays(today, x.date) <= 3 ? " hot" : ""), ahead ? dday(x.date) : x.date.slice(5)));
      b.append(el("span", "kind k-" + x.kind, x.kind));
      b.append(el("span", "t", x.title + (x.subject ? " · " + x.subject : "")));
      b.addEventListener("click", function () { month = x.date.slice(0, 7); renderCalendar(); showDay(x.date); });
      li.append(b);
      ul.append(li);
    });
  }
  $("goalForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const h = Number($("goalHours").value);
    if (!(h >= 0)) return;
    try {
      const data = await send({ action: "setting", name: "weekGoal", value: Math.round(h * 60) });
      settings = Object.assign(settings, data.settings || {});
      $("goalHours").blur();
      renderStats();
      renderStudy();
      status("공부 목표 저장");
    } catch (err) {
      status("목표 저장 실패 : " + err.message, true);
    }
  });

  // ---------- 용돈 ----------
  function renderMoney() {
    const first = toDate(month + "-01");
    $("mTitle").textContent = first.getFullYear() + "년 " + (first.getMonth() + 1) + "월";
    const list = money.filter(function (m) { return m.date.slice(0, 7) === month; });
    const sum = function (t) { return list.filter(function (m) { return m.type === t; }).reduce(function (s, m) { return s + m.amount; }, 0); };
    const inc = sum("수입"), out = sum("지출");
    const budget = Number(settings.monthBudget) || 0;
    $("mIn").textContent = won(inc);
    $("mOut").textContent = won(out);
    $("mLeft").textContent = won(inc - out);
    $("mLeft").classList.toggle("minus", inc - out < 0);
    $("mBudget").textContent = budget ? Math.round((out / budget) * 100) + "%" : "예산 없음";
    $("mBudgetBar").style.width = (budget ? Math.min(100, (out / budget) * 100) : 0) + "%";
    $("mBudgetBar").classList.toggle("over", budget > 0 && out > budget);
    if (document.activeElement !== $("budgetVal")) $("budgetVal").value = budget || "";
    if (!$("mDate").value || $("mDate").value.slice(0, 7) !== month) $("mDate").value = month === today.slice(0, 7) ? today : month + "-01";

    const cats = {};
    list.forEach(function (m) { if (m.type === "지출") cats[m.item] = (cats[m.item] || 0) + m.amount; });
    hbars($("moneyCats"), cats, won, "이번 달 지출 없음");

    const ul = $("moneyList");
    ul.replaceChildren();
    if (!list.length) ul.append(el("li", "empty", "이번 달 기록 없음"));
    list.slice().reverse().forEach(function (m) { const li = el("li"); li.append(moneyRow(m)); ul.append(li); });
  }
  function moneyRow(m) {
    const row = el("div", "line-row money-row");
    row.append(el("span", "dd", md(m.date)));
    row.append(el("span", "kind " + (m.type === "수입" ? "k-공부" : "k-시험"), m.type));
    row.append(el("span", "t", m.item + (m.memo ? " · " + m.memo : "")));
    row.append(el("span", "amt" + (m.type === "지출" ? " out" : ""), (m.type === "지출" ? "-" : "+") + won(m.amount)));
    const del = el("button", "ghost icon del", "×");
    del.type = "button";
    del.setAttribute("aria-label", m.item + " 기록 삭제");
    del.addEventListener("click", async function () {
      if (!confirm("'" + m.item + " " + won(m.amount) + "' 기록을 지울까?")) return;
      try { const data = await send({ action: "money_remove", id: m.id }); money = data.money || money; renderMoney(); renderCalendar(); if ($("dayDlg").open) renderDay(openDay); status("기록 삭제"); }
      catch (err) { status("삭제 실패 : " + err.message, true); }
    });
    row.append(del);
    return row;
  }
  $("moneyForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    $("mBtn").disabled = true;
    try {
      const data = await send({ action: "money", date: $("mDate").value, type: $("mType").value, item: $("mItem").value, amount: Number($("mAmount").value), memo: $("mMemo").value });
      money = data.money || money;
      month = $("mDate").value.slice(0, 7);
      $("mItem").value = ""; $("mAmount").value = ""; $("mMemo").value = "";
      renderMoney();
      renderCalendar();
      status("용돈 기록");
    } catch (err) {
      status("기록 실패 : " + err.message, true);
    } finally {
      $("mBtn").disabled = false;
    }
  });
  $("budgetForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    try {
      const data = await send({ action: "setting", name: "monthBudget", value: Number($("budgetVal").value) || 0 });
      settings = Object.assign(settings, data.settings || {});
      $("budgetVal").blur();
      renderMoney();
      status("예산 저장");
    } catch (err) {
      status("예산 저장 실패 : " + err.message, true);
    }
  });

  // 과목 이름 추천 목록 (시간표 + 지금까지 쓴 과목)
  function renderSubjects() {
    const dl = $("subjectList");
    dl.replaceChildren();
    knownSubjects().sort().forEach(function (s) { const o = el("option"); o.value = s; dl.append(o); });
  }

  // ---------- 로그인 ----------
  $("loginBtn").addEventListener("click", function () { $("loginForm").reset(); $("loginErr").textContent = ""; $("loginDlg").showModal(); $("loginPw").focus(); });
  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    $("loginGo").disabled = true;
    try {
      const data = await post({ action: "read", key: $("loginPw").value });
      if (!data.ok) throw new Error(data.error || "로그인 실패");
      setKey($("loginPw").value);
      $("loginDlg").close();
      await load("로그인");
    } catch (err) {
      $("loginErr").textContent = err.message;
    } finally {
      $("loginGo").disabled = false;
      $("loginPw").value = "";
    }
  });
  $("logoutBtn").addEventListener("click", function () { setKey(""); load("로그아웃"); });

  // ---------- 밝기 ----------
  // 화면 스타일 : 어두움 → 밝음 → 손글씨 노트 → 어두움 (단추에는 다음 스타일 아이콘)
  const THEMES = ["dark", "light", "note"];
  const THEME_NAME = { dark: "어두운 화면으로", light: "밝은 화면으로", note: "손글씨 노트로" };
  function nextTheme() {
    const now = document.documentElement.dataset.theme;
    return THEMES[(THEMES.indexOf(now) + 1) % THEMES.length];
  }
  function paintThemeBtn() {
    const label = THEME_NAME[nextTheme()] + " 바꾸기";
    $("themeBtn").setAttribute("aria-label", label);
    $("themeBtn").title = label;
  }
  $("themeBtn").addEventListener("click", function () {
    const next = nextTheme();
    if (next === "note" && window.loadNoteFont) window.loadNoteFont();
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("study_theme", next); } catch (e) {}
    paintThemeBtn();
  });
  paintThemeBtn();

  // ---------- 탭 · 버튼 ----------
  function selectTab(view) {
    document.querySelectorAll(".tabs [data-view]").forEach(function (t) {
      t.setAttribute("aria-selected", String(t.dataset.view === view));
      $("view-" + t.dataset.view).hidden = t.dataset.view !== view;
    });
  }
  document.querySelectorAll(".tabs [data-view]").forEach(function (tab) {
    tab.addEventListener("click", function () { selectTab(tab.dataset.view); });
  });
  document.querySelectorAll("dialog [data-close]").forEach(function (b) {
    b.addEventListener("click", function () { b.closest("dialog").close(); });
  });
  document.querySelectorAll("dialog").forEach(function (dlg) {
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); }); // 바깥 누르면 닫기
  });
  $("dayDlg").addEventListener("close", function () { openDay = ""; });
  $("prevMonth").addEventListener("click", function () { moveMonth(-1); });
  $("nextMonth").addEventListener("click", function () { moveMonth(1); });
  $("mPrev").addEventListener("click", function () { moveMonth(-1); });
  $("mNext").addEventListener("click", function () { moveMonth(1); });
  $("thisMonth").addEventListener("click", function () { month = today.slice(0, 7); renderCalendar(); if (authed) renderMoney(); });
  $("openAdd").addEventListener("click", function () { openAdd(""); });
  $("dayAdd").addEventListener("click", function () { openAdd(openDay); });
  $("dayMoneyAdd").addEventListener("click", function () {
    const d = openDay;
    $("dayDlg").close();
    month = d.slice(0, 7);
    selectTab("money");
    renderMoney();
    $("mDate").value = d;
    $("mItem").focus();
  });
  $("reload").addEventListener("click", function () { load(); });

  // ---------- 자동 새로 고침 ----------
  // 채팅(MCP) · 다른 기기에서 바꾼 일정이 열어 둔 화면에도 보이도록 30초마다, 탭으로 돌아올 때 다시 읽는다.
  // 입력 중이거나 창(등록 · 날짜 상세 등)이 열려 있으면 건너뛴다.
  let autoBusy = false;
  async function autoLoad() {
    if (autoBusy || document.hidden) return;
    if (document.querySelector("dialog[open]")) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    autoBusy = true;
    try { await load(); } finally { autoBusy = false; }
  }
  setInterval(autoLoad, 30000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) autoLoad(); });

  load();
})();
