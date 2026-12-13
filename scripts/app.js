(function () {
  "use strict";

  const projects = window.PORTFOLIO_PROJECTS || [];
  const requiredText = ["description", "what", "problem", "roleAi", "results", "learned"];

  function usableUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  // description + pageUrl(같은 사이트 안 주소)만 있으면 글 6칸 없이 그 페이지로 바로 연결
  function pageLink(project) {
    if (typeof project.description !== "string" || !project.description.trim()) return null;
    const url = usableUrl(project.pageUrl);
    return url && new URL(url).origin === window.location.origin ? url : null;
  }

  function isReady(project) {
    return requiredText.every((key) => typeof project[key] === "string" && project[key].trim())
      && project.image && usableUrl(project.image.src) && project.image.alt?.trim()
      && Array.isArray(project.evidence) && project.evidence.some((item) => item.label?.trim() && usableUrl(item.url));
  }

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function link(label, href, className) {
    const node = element("a", className, label);
    node.href = href;
    if (new URL(href, window.location.href).origin !== window.location.origin) {
      node.target = "_blank";
      node.rel = "noopener noreferrer";
    }
    return node;
  }

  function todayInKorea() {
    return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
  }

  function renderNewsPanel(data) {
    if (!Array.isArray(data?.news)) return null;
    const articles = data.news
      .filter((item) => typeof item?.title === "string" && item.title.trim() && usableUrl(item.link))
      .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
      .slice(0, 3);
    if (!articles.length) return null;

    const panel = element("section", "feed-panel");
    panel.append(element("h4", "feed-heading", "최근 뉴스"));
    const list = element("ol", "feed-news-list");
    articles.forEach((item) => {
      const row = element("li");
      row.append(link(item.title.trim(), usableUrl(item.link), "feed-news-link"));
      list.append(row);
    });
    panel.append(list);
    return panel;
  }

  function renderMealPanel(data) {
    const mealDate = data?.mealDate ?? data?.meal?.date;
    const mealItems = data?.meals ?? data?.meal?.meals;
    // 오늘 급식, 없으면 피드가 알려 준 다음 급식일(지난 날짜는 숨김)
    if (typeof mealDate !== "string" || mealDate < todayInKorea() || !Array.isArray(mealItems)) return null;
    const meals = mealItems
      .map((item) => {
        const type = item?.type ?? item?.name;
        if (typeof type !== "string" || !type.trim() || !Array.isArray(item.dishes)) return null;
        return {
          type: type.trim(),
          dishes: item.dishes.filter((dish) => typeof dish === "string" && dish.trim()),
        };
      })
      .filter((item) => item?.dishes.length);
    if (!meals.length) return null;

    const panel = element("section", "feed-panel");
    let heading = "오늘 급식";
    if (mealDate !== todayInKorea()) {
      const [y, m, d] = mealDate.split("-").map(Number);
      const day = "일월화수목금토"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
      heading = `다음 급식 · ${m}/${d}(${day})`;
    }
    panel.append(element("h4", "feed-heading", heading));
    const list = element("div", "feed-meal-list");
    meals.forEach((item) => {
      const row = element("div", "feed-meal");
      row.append(element("strong", "feed-meal-type", item.type));
      row.append(element("p", "feed-meal-dishes", item.dishes.join(" · ")));
      list.append(row);
    });
    panel.append(list);
    return panel;
  }

  function renderNewsCard(project, index) {
    const card = element("article", "project-card news-card");
    const top = element("div", "card-top");
    top.append(element("span", "card-number", `${String(index + 1).padStart(2, "0")} / ${project.label}`));
    card.append(top);
    card.append(element("h3", "card-title", project.cardTitle || project.name));
    const panels = element("div", "feed-panels");
    card.append(panels);

    const feedUrl = usableUrl(project.feedUrl);
    if (feedUrl) {
      fetch(feedUrl, { cache: "no-store" })
        .then((response) => {
          if (!response.ok) throw new Error("피드를 불러오지 못했습니다.");
          return response.json();
        })
        .then((data) => {
          const news = renderNewsPanel(data);
          const meal = renderMealPanel(data);
          if (news) panels.append(news);
          if (meal) panels.append(meal);
          const sentAt = data?.sentAt ?? data?.updatedAt;
          if ((news || meal) && sentAt && !Number.isNaN(Date.parse(sentAt))) {
            const date = new Intl.DateTimeFormat("ko-KR", {
              timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit",
              hour: "2-digit", minute: "2-digit", hour12: false,
            }).format(new Date(sentAt));
            card.append(element("p", "feed-updated", `업데이트 · ${date}`));
          }
        })
        .catch(() => {});
    }
    return card;
  }

  // 일정공부 카드 : 오늘 일정 중 '공개'로 표시한 것만 (전체는 앱에서 로그인한 본인만)
  function renderStudyToday(body) {
    const api = usableUrl(window.SCHEDULE_API);
    if (!api) return;
    const panel = element("section", "feed-panel study-today");
    panel.append(element("h4", "feed-heading", "오늘 일정"));
    const list = element("ol", "study-today-list");
    const note = element("p", "study-today-note", "불러오는 중");
    panel.append(list, note);
    body.append(panel);
    // 열어 둔 채로도 바뀐 일정이 보이도록 30초마다, 탭으로 돌아올 때 다시 읽는다.
    const fill = () => {
    if (document.hidden) return;
    fetch(api, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("일정을 불러오지 못했습니다.");
        return response.json();
      })
      .then((data) => {
        const today = typeof data?.today === "string" ? data.today : todayInKorea();
        const items = (Array.isArray(data?.items) ? data.items : [])
          .filter((item) => item?.public === true && typeof item.title === "string" && item.title.trim())
          .filter((item) => item.date === today || (item.endDate && item.date <= today && today <= item.endDate))
          .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
        list.replaceChildren();
        if (!items.length) { note.textContent = "오늘 공개한 일정 없음"; if (!note.isConnected) panel.append(note); return; }
        note.remove();
        items.forEach((item) => {
          const row = element("li", "study-today-row");
          row.append(element("strong", "study-today-time", item.endDate ? "종일" : (item.time || "종일")));
          row.append(element("span", "study-today-title", item.title.trim()));
          if (item.kind) row.append(element("em", "study-today-kind", item.kind));
          if (item.done) row.classList.add("is-done");
          list.append(row);
        });
      })
      .catch(() => { if (!list.children.length) { note.textContent = "지금은 일정을 불러올 수 없음"; if (!note.isConnected) panel.append(note); } });
    };
    fill();
    setInterval(fill, 30000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) fill(); });
  }

  function renderHome(root) {
    let readyCount = 0;
    projects.forEach((project, index) => {
      if (project.id === "news") {
        root.append(renderNewsCard(project, index));
        return;
      }
      const page = pageLink(project);
      const ready = Boolean(isReady(project)) || Boolean(page);
      if (ready) readyCount++;
      const card = element("article", `project-card${ready ? " is-ready" : ""}`);
      const top = element("div", "card-top");
      top.append(element("span", "card-number", `${String(index + 1).padStart(2, "0")} / ${project.label}`));
      top.append(element("span", "card-status", project.id === "study" && page ? "오늘 일정 공개" : ready ? "내용 보기 가능" : "준비 중"));
      card.append(top);
      const mark = element("span", "card-mark", String(index + 1).padStart(2, "0"));
      mark.setAttribute("aria-hidden", "true");
      card.append(mark);
      const body = element("div", "card-body");
      body.append(element("h3", "card-title", project.cardTitle || project.name));
      if (page && project.id === "study") {
        body.append(element("p", "card-description", project.description));
        renderStudyToday(body);
        body.append(link("앱 열기 ↗", page, "card-link"));
      } else if (page) {
        body.append(element("p", "card-description", project.description));
        body.append(link("화면 보기 ↗", page, "card-link"));
      } else if (ready) {
        body.append(element("p", "card-description", project.description));
        const image = element("img", "card-image");
        image.src = usableUrl(project.image.src);
        image.alt = project.image.alt;
        image.loading = "lazy";
        body.append(image);
        body.append(link("상세 보기 ↗", `project.html?id=${encodeURIComponent(project.id)}`, "card-link"));
      }
      card.append(body);
      root.append(card);
    });
    const pendingCount = projects.filter((project) => project.id !== "news").length - readyCount;
    document.getElementById("project-count").textContent = `${String(projects.length).padStart(2, "0")} / ${readyCount ? `${readyCount}개 공개` : `${pendingCount}개 준비 중`}`;
  }

  function detailSection(title, text) {
    const section = element("section", "detail-section");
    section.append(element("h2", "detail-heading", title));
    section.append(element("p", "detail-copy", text));
    return section;
  }

  function renderDetail(root) {
    const id = new URLSearchParams(window.location.search).get("id");
    const project = projects.find((item) => item.id === id);
    if (!project || !isReady(project)) {
      root.append(element("p", "section-kicker", "PROJECT / COMING SOON"));
      root.append(element("h1", "detail-title", project ? project.name : "프로젝트"));
      root.append(element("p", "detail-copy", project ? "이 프로젝트의 내용은 준비 중입니다." : "해당 프로젝트를 찾을 수 없습니다."));
      root.append(link("프로젝트 목록으로 돌아가기 ↗", "index.html#projects", "hero-link"));
      return;
    }

    document.title = `${project.name} · 해양마`;
    root.append(element("p", "section-kicker", `PROJECT / ${project.label}`));
    root.append(element("h1", "detail-title", project.name));
    root.append(element("p", "detail-intro", project.description));
    root.append(detailSection("무엇을 만들었나", project.what));
    root.append(detailSection("해결하려던 문제", project.problem));
    root.append(detailSection("본인이 맡은 일과 AI 활용 방법", project.roleAi));
    const result = detailSection("실행 화면과 확인 가능한 결과물", project.results);
    const image = element("img", "detail-image");
    image.src = usableUrl(project.image.src);
    image.alt = project.image.alt;
    result.append(image);
    const evidenceList = element("ul", "evidence-list");
    project.evidence.forEach((item) => {
      const href = usableUrl(item.url);
      if (href && item.label?.trim()) {
        const li = element("li");
        li.append(link(`${item.label} ↗`, href));
        evidenceList.append(li);
      }
    });
    result.append(evidenceList);
    root.append(result);
    const finalSection = element("section", "detail-section");
    finalSection.append(element("h2", "detail-heading", "실행 링크와 배운 점"));
    const runUrl = usableUrl(project.runUrl);
    if (runUrl) finalSection.append(link("앱 실행하기 ↗", runUrl, "detail-run-link"));
    finalSection.append(element("p", "detail-copy", project.learned));
    root.append(finalSection);
  }

  const grid = document.getElementById("project-grid");
  if (grid) renderHome(grid);
  const detail = document.getElementById("project-detail");
  if (detail) renderDetail(detail);

  function setupContact() {
    const form = document.getElementById("contact-form");
    if (!form) return;
    const nameField = document.getElementById("contact-name");
    const kindField = document.getElementById("contact-kind");
    const messageField = document.getElementById("contact-message");
    const status = document.getElementById("contact-status");
    const fallback = document.getElementById("contact-fallback");
    const copyText = document.getElementById("contact-copy-text");
    const openLink = document.getElementById("contact-open-link");
    const directSend = document.getElementById("contact-direct-send");
    const kakaoUrl = "https://open.kakao.com/o/soGtjIld";
    const scriptUrl = "https://script.google.com/macros/s/AKfycbxhULWuS6-DRy5rUFQ98w38oE3r0iSfzwY5twaUx7o_TeFQZkqj1AWZpyqFU7xbPmos/exec";

    function clearFeedback() {
      status.hidden = true;
      fallback.hidden = true;
      openLink.hidden = true;
      copyText.value = "";
    }

    function contactValues() {
      nameField.value = nameField.value.trim();
      messageField.value = messageField.value.trim();
      if (!form.reportValidity()) return null;
      return { name: nameField.value, kind: kindField.value, message: messageField.value };
    }

    function postContact(values) {
      return new Promise((resolve, reject) => {
        const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const frameName = `contact-response-${token}`;
        const frame = document.createElement("iframe");
        frame.name = frameName;
        frame.title = "문의 전송 응답";
        frame.hidden = true;
        const request = document.createElement("form");
        request.method = "POST";
        request.action = scriptUrl;
        request.target = frameName;
        request.hidden = true;
        for (const [key, value] of Object.entries({ ...values, token })) {
          const field = document.createElement("input");
          field.type = "hidden";
          field.name = key;
          field.value = value;
          request.append(field);
        }
        let done = false;
        let timer;
        function finish(result, error) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          window.removeEventListener("message", onMessage);
          request.remove();
          frame.remove();
          if (error) reject(error);
          else resolve(result);
        }
        function onMessage(event) {
          const data = event.data;
          if (data?.type !== "portfolio-contact-result" || data.token !== token) return;
          finish(data);
        }
        window.addEventListener("message", onMessage);
        timer = window.setTimeout(() => finish(null, new Error("response_timeout")), 20000);
        document.body.append(frame, request);
        try {
          request.submit();
        } catch (error) {
          finish(null, error);
        }
      });
    }

    const aiceaSend = document.getElementById("contact-aicea-send");
    const messages = {
      mail: {
        sent: "전송됨",
        daily_limit: "오늘 접수 가능한 20건이 모두 찼습니다. 카톡으로 문의해 주세요.",
        mail_error: "문의는 저장됐지만 메일 알림에 실패했습니다. 카톡으로 문의해 주세요.",
      },
      aicea: {
        sent: "협회 담당자 카카오톡으로 전송됨",
        daily_limit: "오늘 협회 문의 13건이 모두 찼습니다. 이메일 알림이나 카톡으로 문의해 주세요.",
        not_ready: "협회 문의는 아직 준비 중입니다. 이메일 알림이나 카톡으로 문의해 주세요.",
        alimtalk_error: "문의는 저장됐지만 카카오톡 알림 전송에 실패했습니다. 카톡으로 문의해 주세요.",
      },
    };
    const closedText = "문의 접수 기간이 끝났습니다. 카톡으로 문의해 주세요.";

    function setupSend(button, route) {
      if (!button) return;
      const label = button.textContent;
      const text = messages[route];
      button.addEventListener("click", async () => {
        const values = contactValues();
        if (!values) return;
        clearFeedback();
        button.disabled = true;
        button.textContent = "전송 중…";
        try {
          const result = await postContact(route === "aicea" ? { ...values, route } : values);
          if (result.ok) {
            status.textContent = text.sent;
            form.reset();
          } else if (result.code === "closed") {
            status.textContent = closedText;
          } else {
            status.textContent = text[result.code] || "전송에 실패했습니다. 카톡으로 문의해 주세요.";
          }
        } catch {
          status.textContent = "전송 결과를 확인하지 못했습니다. 카톡으로 문의해 주세요. 이미 접수됐을 수 있습니다.";
        } finally {
          status.hidden = false;
          button.disabled = false;
          button.textContent = label;
        }
      });
    }
    setupSend(directSend, "mail");
    setupSend(aiceaSend, "aicea");

    [nameField, messageField].forEach((field) => field.addEventListener("input", () => field.setCustomValidity("")));
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const values = contactValues();
      if (!values) return;

      const text = `[포트폴리오 문의] 이름 : ${values.name} / 종류 : ${values.kind} / 내용 : ${values.message}`;
      clearFeedback();

      let copyTask;
      try {
        copyTask = navigator.clipboard?.writeText(text) ?? Promise.reject(new Error("클립보드 사용 불가"));
      } catch (error) {
        copyTask = Promise.reject(error);
      }
      try {
        await copyTask;
        status.textContent = "복사됨 · 채팅창에 붙여 넣고 전송";
      } catch {
        status.textContent = "복사되지 않았습니다. 아래 글을 직접 복사한 뒤 카카오톡 채팅을 열어 주세요.";
        copyText.value = text;
        fallback.hidden = false;
        openLink.hidden = false;
        status.hidden = false;
        return;
      }
      status.hidden = false;
      try {
        const chatWindow = window.open(kakaoUrl, "_blank");
        if (chatWindow) chatWindow.opener = null;
        else openLink.hidden = false;
      } catch {
        openLink.hidden = false;
      }
    });
  }

  setupContact();

  // 휴대폰 설치와 오프라인 열기 (https 주소 또는 localhost에서만 동작)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js?v=news-alert-2").catch(() => {}));
  }
})();
