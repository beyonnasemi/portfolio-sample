// 일정공부 2판 : 달력 대시보드 · 날짜 상세 · 학교 시간표 · 공부 관리
// 웹 앱 주소 하나(config.js 의 SCHEDULE_API)에서 일정 · 시간표 · 설정을 읽고, 바뀐 내용을 보낸다.
(function () {
  const API = window.SCHEDULE_API;
  const $ = function (id) { return document.getElementById(id); };
  const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  const TT_DAYS = ["월", "화", "수", "목", "금"];

  let today = "";
  let items = [];
  let timetable = [];
  let settings = { weekGoal: 600 };
  let month = "";        // 달력에 보이는 달 (YYYY-MM)
  let openDay = "";      // 상세 창에 열린 날짜
  let ttCell = null;     // 고치는 시간표 칸 { day, period }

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

  async function send(body) {
    // 글자 그대로 보내야(text/plain) 브라우저가 미리 확인 요청을 하지 않아 앱스 스크립트가 받는다
    const res = await fetch(API, { method: "POST", body: JSON.stringify(body) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "요청 실패");
    return data;
  }

  // ---------- 불러오기 ----------
  async function load(done) {
    if (!API) { status("config.js 에 웹 앱 주소가 비어 있음", true); return; }
    status("불러오는 중");
    try {
      const res = await fetch(API);
      const data = await res.json();
      today = data.today || ymd(new Date());
      items = data.items || [];
      timetable = data.timetable || [];
      settings = Object.assign({ weekGoal: 600 }, data.settings || {});
      if (!month) month = today.slice(0, 7);
      $("today").textContent = "오늘 " + today + " (" + dayName(today) + ")";
      renderAll();
      status((done ? done + " · " : "") + "일정 " + items.length + "건");
    } catch (err) {
      status("불러오기 실패 : " + err.message, true);
    }
  }

  function renderAll() {
    renderStats();
    renderCalendar();
    renderTimetable();
    renderStudy();
    renderSubjects();
    if (openDay && $("dayDlg").open) renderDay(openDay);
  }

  // ---------- 위쪽 요약 4칸 ----------
  function renderStats() {
    const todays = items.filter(function (x) { return x.date === today; });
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

  // ---------- 달력 ----------
  function renderCalendar() {
    const first = toDate(month + "-01");
    $("monthTitle").textContent = first.getFullYear() + "년 " + (first.getMonth() + 1) + "월";
    const grid = $("calGrid");
    grid.replaceChildren();
    const start = addDays(month + "-01", -first.getDay());
    const byDate = {};
    items.forEach(function (x) { (byDate[x.date] = byDate[x.date] || []).push(x); });

    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i);
      if (i === 35 && d.slice(0, 7) !== month) break; // 6째 줄이 다음 달뿐이면 생략
      const list = byDate[d] || [];
      const cell = el("button", "cal-cell");
      cell.type = "button";
      if (d.slice(0, 7) !== month) cell.classList.add("other");
      if (d === today) cell.classList.add("today");
      const w = toDate(d).getDay();
      if (w === 0) cell.classList.add("sun");
      if (w === 6) cell.classList.add("sat");
      cell.append(el("span", "num", String(toDate(d).getDate())));
      const box = el("span", "evs");
      list.slice(0, 3).forEach(function (x) {
        const ev = el("span", "ev k-" + x.kind + (x.done ? " done" : ""), x.title);
        box.append(ev);
      });
      if (list.length > 3) box.append(el("span", "more", "+" + (list.length - 3)));
      cell.append(box);
      if (list.length) cell.append(el("span", "cnt", String(list.length)));
      cell.setAttribute("aria-label", d + " 일정 " + list.length + "개");
      cell.addEventListener("click", function () { showDay(d); });
      grid.append(cell);
    }
  }
  function moveMonth(n) {
    const d = toDate(month + "-01");
    d.setMonth(d.getMonth() + n);
    month = ymd(d).slice(0, 7);
    renderCalendar();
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
    const w = dayName(d);
    const classes = timetable.filter(function (x) { return x.day === w; }).sort(function (a, b) { return a.period - b.period; });
    if (classes.length) {
      tt.append(el("span", "chips-k", "시간표"));
      classes.forEach(function (x) { tt.append(el("span", "chip", x.period + "교시 " + x.subject)); });
    }
    const box = $("dayItems");
    box.replaceChildren();
    const list = items.filter(function (x) { return x.date === d; });
    if (!list.length) box.append(el("p", "empty", "이 날짜의 일정 없음"));
    list.forEach(function (it) { box.append(itemRow(it)); });
  }
  function itemRow(it) {
    const row = el("div", "item" + (it.done ? " done" : ""));
    const check = el("input");
    check.type = "checkbox";
    check.checked = it.done;
    check.setAttribute("aria-label", it.title + " 완료 표시");

    const body = el("div", "body");
    const name = el("div", "name");
    name.append(el("span", "kind k-" + it.kind, it.kind), document.createTextNode(" " + it.title));
    body.append(name);
    const meta = [it.time || "시간 없음"];
    if (it.subject) meta.push(it.subject);
    if (it.minutes != null) meta.push(hm(it.minutes) + (it.done ? "" : " 계획"));
    meta.push(it.via === "채팅" ? "채팅 등록" : "앱 등록");
    body.append(el("div", "meta", meta.join(" · ")));
    if (it.memo) body.append(el("div", "memo", it.memo));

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
      const body = { action: "done", id: it.id, done: check.checked };
      if (mins && mins.value !== "") body.minutes = Number(mins.value);
      try {
        await send(body);
        await load(check.checked ? "완료 저장" : "완료 취소");
      } catch (err) {
        check.checked = !check.checked;
        check.disabled = false;
        status("저장 실패 : " + err.message, true);
      }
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
    row.append(del);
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
    $("subjectWrap").hidden = k === "일정";
    $("minutesWrap").hidden = k !== "공부";
  }
  $("kind").addEventListener("change", toggleKind);
  $("addForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    $("addBtn").disabled = true;
    const k = $("kind").value;
    try {
      await send({
        action: "add",
        title: $("title").value,
        date: $("date").value,
        time: $("time").value,
        kind: k,
        subject: k === "일정" ? "" : $("subject").value,
        minutes: k === "공부" ? $("minutes").value : "",
        memo: $("memo").value,
        via: "앱"
      });
      const d = $("date").value;
      $("addDlg").close();
      month = d.slice(0, 7);
      await load("등록 완료");
      if ($("dayDlg").open) renderDay(openDay);
    } catch (err) {
      status("등록 실패 : " + err.message, true);
    } finally {
      $("addBtn").disabled = false;
    }
  });

  // ---------- 시간표 ----------
  function renderTimetable() {
    const max = Math.max(7, timetable.reduce(function (m, x) { return Math.max(m, x.period); }, 0));
    const table = $("ttTable");
    table.replaceChildren();
    const head = el("tr");
    head.append(el("th", "", ""));
    const todayName = today ? dayName(today) : "";
    TT_DAYS.forEach(function (d) { head.append(el("th", d === todayName ? "is-today" : "", d)); });
    table.append(head);
    for (let p = 1; p <= max; p++) {
      const tr = el("tr");
      tr.append(el("th", "", p + "교시"));
      TT_DAYS.forEach(function (d) {
        const hit = timetable.filter(function (x) { return x.day === d && x.period === p; })[0];
        const td = el("td", d === todayName ? "is-today" : "");
        const b = el("button", "tt-cell" + (hit ? " has" : ""), hit ? hit.subject : "+");
        b.type = "button";
        b.setAttribute("aria-label", d + "요일 " + p + "교시 " + (hit ? hit.subject : "비어 있음"));
        b.addEventListener("click", function () {
          ttCell = { day: d, period: p };
          $("ttTitle").textContent = d + "요일 " + p + "교시";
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
      const data = await send({ action: "timetable", day: ttCell.day, period: ttCell.period, subject: subject });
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

    // 과목별 (이번 주, 완료한 공부 시간)
    const bySub = {};
    weekItems.forEach(function (x) {
      const m = studyMinutes(x);
      if (m) { const k = subjectOf(x); bySub[k] = (bySub[k] || 0) + m; }
    });
    const subs = Object.keys(bySub).sort(function (a, b) { return bySub[b] - bySub[a]; });
    const top = subs.length ? bySub[subs[0]] : 0;
    const hb = $("subjectBars");
    hb.replaceChildren();
    if (!subs.length) hb.append(el("p", "empty", "이번 주 완료한 공부 없음 · 공부 일정을 완료 체크하면 쌓임"));
    subs.forEach(function (s) {
      const row = el("div", "hbar");
      row.append(el("span", "lab", s));
      const track = el("span", "track");
      const fill = el("i");
      fill.style.width = (bySub[s] / top) * 100 + "%";
      track.append(fill);
      row.append(track, el("span", "val", hm(bySub[s])));
      hb.append(row);
    });

    // 최근 7일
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

    // 다가오는 시험 · 과제 (오늘부터 30일)
    fillList($("upcoming"), items.filter(function (x) {
      return (x.kind === "시험" || x.kind === "과제") && !x.done && x.date >= today && x.date <= addDays(today, 30);
    }), "30일 안에 시험 · 과제 없음", true);

    // 밀린 공부 · 과제 (지난 날짜인데 완료 안 함)
    fillList($("overdue"), items.filter(function (x) {
      return (x.kind === "공부" || x.kind === "과제") && !x.done && x.date < today;
    }).reverse(), "밀린 것 없음", false);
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

  // 과목 이름 추천 목록 (시간표 + 지금까지 쓴 과목)
  function renderSubjects() {
    const dl = $("subjectList");
    dl.replaceChildren();
    knownSubjects().sort().forEach(function (s) { const o = el("option"); o.value = s; dl.append(o); });
  }

  // ---------- 탭 · 버튼 ----------
  document.querySelectorAll(".tabs [data-view]").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tabs [data-view]").forEach(function (t) {
        t.setAttribute("aria-selected", String(t === tab));
        $("view-" + t.dataset.view).hidden = t !== tab;
      });
    });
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
  $("thisMonth").addEventListener("click", function () { month = today.slice(0, 7); renderCalendar(); });
  $("openAdd").addEventListener("click", function () { openAdd(""); });
  $("dayAdd").addEventListener("click", function () { openAdd(openDay); });
  $("reload").addEventListener("click", function () { load(); });

  load();
})();
