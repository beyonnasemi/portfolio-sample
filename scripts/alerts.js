// '나의 알림' 페이지 : 앱스 스크립트 웹 앱이 주는 마지막 알림(JSON)을 불러와 보여 준다.
// 자료가 없는 영역은 만들지 않는다. 글자는 textContent로만 넣어 제목 속 꺾쇠가 태그로 해석되지 않게 한다.
(function () {
  "use strict";

  // 본인 앱스 스크립트 웹 앱 주소로 교체 (메일 주소 같은 개인정보는 응답에 넣지 않는다)
  const ALERT_URL = "https://script.google.com/macros/s/AKfycbwkHItM3go81rQD8fLzHewCiijwYLSX672QDqpdAAk-3pmvz-VfWETJS1_GceFi9FicTA/exec";

  const areas = document.getElementById("alert-areas");
  const updated = document.getElementById("alert-updated");

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function addArea(title, count) {
    const section = el("section", "detail-section");
    const head = el("h2", "detail-heading", title);
    if (count) head.append(el("span", "alert-count", String(count).padStart(2, "0")));
    section.append(head);
    areas.append(section);
    return section;
  }

  function showMeal(meal) {
    if (!meal || !Array.isArray(meal.meals) || !meal.meals.length) return;
    const section = addArea("오늘의 급식");
    const grid = el("div", "meal-grid");
    meal.meals.forEach((item) => {
      const box = el("div", "meal-box");
      const type = el("p", "meal-type", item.type);
      if (item.kcal) type.append(el("span", "", item.kcal));
      box.append(type, el("p", "meal-dishes", (item.dishes || []).join(" · ")));
      grid.append(box);
    });
    section.append(grid);
  }

  function safeLink(value) {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function showArticles(title, items) {
    if (!Array.isArray(items) || !items.length) return;
    const list = el("ul", "alert-list");
    items.forEach((item) => {
      const href = safeLink(item.link);
      if (!href || !item.title) return;
      const link = el("a", "alert-link", item.title);
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const meta = el("p", "alert-meta");
      if (item.keyword) meta.append(el("span", "alert-tag", item.keyword));
      const when = item.date ? new Date(item.date).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
      meta.append([item.source, when].filter(Boolean).join(" · "));
      const row = el("li");
      row.append(link, meta);
      list.append(row);
    });
    if (list.children.length) addArea(title, list.children.length).append(list);
  }

  fetch(ALERT_URL)
    .then((response) => {
      if (!response.ok) throw new Error("응답 코드 " + response.status);
      return response.json();
    })
    .then((data) => {
      updated.textContent = data.updatedAt ? "마지막 갱신 · " + new Date(data.updatedAt).toLocaleString("ko-KR") : "아직 발송 기록이 없습니다.";
      showMeal(data.meal);
      showArticles("관심 뉴스", data.news);
      showArticles("진로 소식", data.career);
      if (!areas.children.length) areas.append(el("p", "detail-copy", "표시할 알림이 없습니다."));
    })
    .catch((error) => {
      updated.textContent = "알림을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요. (" + error.message + ")";
    });
})();
