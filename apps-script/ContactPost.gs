// 기존 doGet(e)는 그대로 두고, 이 파일을 같은 Apps Script 프로젝트에 추가합니다.
// 알림은 웹 앱을 실행하는 계정으로 보냅니다.
// 첫 문의 때 스프레드시트를 만들고 ID를 스크립트 속성에 자동 저장합니다.

function doPost(e) {
  const token = String((e && e.parameter && e.parameter.token) || "");
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(token)) {
    return contactResponse_("", false, "invalid_request");
  }

  try {
    const values = e.parameter || {};
    const name = String(values.name || "").trim();
    const kind = String(values.kind || "");
    const message = String(values.message || "").trim();
    if (!name || name.length > 80 || !["협업 제안", "질문", "기타"].includes(kind) ||
        !message || message.length > 500) {
      return contactResponse_(token, false, "invalid_request");
    }

    const recipient = String(Session.getEffectiveUser().getEmail() || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return contactResponse_(token, false, "not_configured");
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return contactResponse_(token, false, "busy");
    try {
      const properties = PropertiesService.getScriptProperties();
      const spreadsheetId = properties.getProperty("CONTACT_SPREADSHEET_ID");
      let book;
      if (spreadsheetId) {
        book = SpreadsheetApp.openById(spreadsheetId);
      } else {
        book = SpreadsheetApp.create("포트폴리오 문의");
        const firstSheet = book.getSheets()[0];
        firstSheet.setName("문의");
        firstSheet.appendRow(["접수 시각", "이름", "문의 종류", "내용"]);
        properties.setProperty("CONTACT_SPREADSHEET_ID", book.getId());
      }
      let sheet = book.getSheetByName("문의");
      if (!sheet) {
        sheet = book.insertSheet("문의");
        sheet.appendRow(["접수 시각", "이름", "문의 종류", "내용"]);
      }

      const today = Utilities.formatDate(new Date(), "Asia/Seoul", "yyyy-MM-dd");
      const lastRow = sheet.getLastRow();
      const dates = lastRow > 1 ? sheet.getRange(2, 1, lastRow - 1, 1).getValues() : [];
      const receivedToday = dates.filter(([value]) =>
        value instanceof Date && Utilities.formatDate(value, "Asia/Seoul", "yyyy-MM-dd") === today
      ).length;
      if (receivedToday >= 20) return contactResponse_(token, false, "daily_limit");
      if (MailApp.getRemainingDailyQuota() < 1) return contactResponse_(token, false, "mail_quota");

      // 수식으로 해석될 수 있는 입력은 텍스트로 저장합니다.
      const plainCell = (value) => /^[=+\-@]/.test(value) ? "'" + value : value;
      const receivedAt = new Date();
      sheet.appendRow([receivedAt, plainCell(name), kind, plainCell(message)]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    try {
      MailApp.sendEmail(
        recipient,
        "[포트폴리오 문의] " + kind,
        "이름 : " + name + "\n종류 : " + kind + "\n내용 : " + message
      );
    } catch (error) {
      console.error("문의는 저장됐지만 메일 알림 실패: " + error);
      return contactResponse_(token, false, "mail_error");
    }
    return contactResponse_(token, true, "sent");
  } catch (error) {
    console.error("문의 접수 실패: " + error);
    return contactResponse_(token, false, "server_error");
  }
}

function contactResponse_(token, ok, code) {
  const result = JSON.stringify({ type: "portfolio-contact-result", token: token, ok: ok, code: code });
  const html = "<!doctype html><html><body><script>window.top.postMessage(" + result + ", '*');</script></body></html>";
  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
