// 일정공부 화면 : 웹 앱 주소에서 일정을 읽어 보여 주고, 등록 · 완료 표시를 보낸다.
(function () {
  const API = window.SCHEDULE_API;
  const $ = function (id) { return document.getElementById(id); };
  const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
  let today = "";

  function status(text, isError) {
    $("status").textContent = text;
    $("status").className = "status" + (isError ? " err" : "");
  }

  function dayLabel(date) {
    const d = new Date(date + "T00:00:00");
    const label = date + " (" + WEEK[d.getDay()] + ")";
    return date === today ? "오늘 · " + label : label;
  }

  async function send(body) {
    // 글자 그대로 보내야(text/plain) 브라우저가 미리 확인 요청을 하지 않아 앱스 스크립트가 받는다
    const res = await fetch(API, { method: "POST", body: JSON.stringify(body) });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "요청 실패");
    return data;
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text; // 글자로만 넣는다(다른 사람이 넣은 내용이 코드로 실행되지 않게)
    return node;
  }

  function render(items) {
    const list = $("list");
    list.replaceChildren();
    if (!items.length) {
      list.append(el("p", "empty", "등록된 일정 없음"));
      return;
    }
    let lastDate = "";
    items.forEach(function (it) {
      if (it.date !== lastDate) {
        lastDate = it.date;
        list.append(el("h2", "day" + (it.date === today ? " is-today" : ""), dayLabel(it.date)));
      }
      const row = el("div", "item" + (it.done ? " done" : ""));
      const check = el("input");
      check.type = "checkbox";
      check.checked = it.done;
      check.setAttribute("aria-label", it.title + " 완료 표시");
      check.addEventListener("change", async function () {
        check.disabled = true;
        try {
          await send({ action: "done", id: it.id, done: check.checked });
          await load("완료 표시 저장");
        } catch (err) {
          check.checked = !check.checked;
          check.disabled = false;
          status("저장 실패 : " + err.message, true);
        }
      });
      const body = el("div");
      body.append(el("div", "name", it.title));
      body.append(el("div", "meta", (it.time || "시간 없음") + " · " + it.kind));
      const tag = el("span", "tag" + (it.via === "채팅" ? " chat" : ""), it.via || "앱");
      row.append(check, body, tag);
      list.append(row);
    });
  }

  async function load(done) {
    if (!API) {
      status("config.js 에 웹 앱 주소가 비어 있음", true);
      return;
    }
    status("불러오는 중");
    try {
      const res = await fetch(API);
      const data = await res.json();
      today = data.today || "";
      $("today").textContent = today ? "오늘 " + dayLabel(today).replace("오늘 · ", "") : "";
      if (!$("date").value) $("date").value = today;
      render(data.items || []);
      status((done ? done + " · " : "") + "일정 " + (data.items || []).length + "건");
    } catch (err) {
      status("불러오기 실패 : " + err.message, true);
    }
  }

  $("addForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    $("addBtn").disabled = true;
    try {
      await send({
        action: "add",
        title: $("title").value,
        date: $("date").value,
        time: $("time").value,
        kind: $("kind").value,
        via: "앱"
      });
      $("title").value = "";
      $("time").value = "";
      await load("등록 완료");
    } catch (err) {
      status("등록 실패 : " + err.message, true);
    } finally {
      $("addBtn").disabled = false;
    }
  });

  $("reload").addEventListener("click", function () { load(); });
  load();
})();
