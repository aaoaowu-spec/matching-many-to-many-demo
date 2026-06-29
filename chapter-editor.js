const data = loadMatchingData();
const previewBody = document.getElementById("previewBody");
const settingsMask = document.getElementById("settingsMask");

function initChapter() {
  renderPreviewBody();
  bindModal();
  document.getElementById("backToInput").addEventListener("click", () => {
    location.href = "index.html";
  });
  document.getElementById("openPreviewPage").addEventListener("click", () => {
    saveMatchingData(data);
    location.href = "preview.html";
  });
  window.addEventListener("resize", () => drawStaticLines("teacherBoard", data.standardLinks, ""));
}

function renderPreviewBody() {
  const mode = detectMatchMode(data);
  previewBody.innerHTML = `
    <div id="teacherBoard" class="match-board display-match-board">
      ${renderMatchingBoard(data, data.standardLinks, { readonly: true })}
    </div>
    <div class="answer-title"><span class="spark">✦</span>答案 ︿</div>
    <div class="answer-tags">${formatAnswerTags(data.standardLinks).map((tag) => `<span class="tag">${tag}</span>`).join("")}</div>
    <div class="answer-title"><span class="spark">✦</span>解析 ︿</div>
    <div class="analysis-text">${escapeHtml(data.analysis || "解析")}</div>
    <div class="hint-line" style="padding-left:34px;margin-top:14px;">当前匹配类型：${mode}；标准连线 ${data.standardLinks.length} 条；总分 ${data.totalScore} 分。</div>
  `;
  requestAnimationFrame(() => drawStaticLines("teacherBoard", data.standardLinks, ""));
}

function renderMatchingBoard(question, links, options = {}) {
  return `
    <div class="match-column left-match">
      ${question.leftItems.map((item) => `<div class="match-node"><span>${item.no}. ${escapeHtml(item.text)}</span><i class="port left-port"></i></div>`).join("")}
    </div>
    <svg class="line-layer"></svg>
    <div></div>
    <div class="match-column right-match">
      ${question.rightItems.map((item) => `<div class="match-node"><i class="port right-port"></i><span>${item.no}. ${escapeHtml(item.text)}</span></div>`).join("")}
    </div>
  `;
}

function drawStaticLines(boardId, links, className) {
  const board = document.getElementById(boardId);
  if (!board) return;
  const svg = board.querySelector(".line-layer");
  if (!svg) return;
  const leftNodes = [...board.querySelectorAll(".left-match .match-node")];
  const rightNodes = [...board.querySelectorAll(".right-match .match-node")];
  svg.innerHTML = "";
  const box = board.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  links.forEach((link) => {
    const leftIndex = data.leftItems.findIndex((item) => item.no === link.left);
    const rightIndex = data.rightItems.findIndex((item) => item.no === link.right);
    const left = leftNodes[leftIndex];
    const right = rightNodes[rightIndex];
    if (!left || !right) return;
    const l = left.getBoundingClientRect();
    const r = right.getBoundingClientRect();
    const x1 = l.right - box.left;
    const y1 = l.top + l.height / 2 - box.top;
    const x2 = r.left - box.left;
    const y2 = r.top + r.height / 2 - box.top;
    const mid = (x2 - x1) * 0.42;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M ${x1} ${y1} C ${x1 + mid} ${y1}, ${x2 - mid} ${y2}, ${x2} ${y2}`);
    if (className) path.classList.add(className);
    svg.appendChild(path);
  });
}

function bindModal() {
  document.getElementById("openQuestionSettings").addEventListener("click", openSettings);
  ["closeQuestionSettings", "cancelQuestionSettings"].forEach((id) => {
    document.getElementById(id).addEventListener("click", closeModal);
  });
  document.getElementById("saveQuestionSettings").addEventListener("click", () => {
    const total = Number(document.getElementById("totalScoreInput").value);
    if (!Number.isFinite(total) || total <= 0) {
      showToast("请输入有效总分");
      return;
    }
    data.totalScore = total;
    saveMatchingData(data);
    showToast("设置已保存");
    closeModal();
    renderPreviewBody();
  });
  document.querySelectorAll(".fake-select").forEach((select) => {
    const trigger = select.querySelector("button");
    trigger.addEventListener("click", () => select.classList.toggle("open"));
    select.querySelectorAll(".fake-options button").forEach((option) => {
      option.addEventListener("click", () => {
        select.querySelector("span").textContent = option.textContent;
        select.querySelectorAll(".fake-options button").forEach((item) => item.classList.remove("active"));
        option.classList.add("active");
        select.classList.remove("open");
      });
    });
  });
}

function openSettings() {
  const totalScoreInput = document.getElementById("totalScoreInput");
  if (totalScoreInput) {
    totalScoreInput.value = Number(data.totalScore || 10);
  }
  settingsMask.classList.add("show");
  settingsMask.setAttribute("aria-hidden", "false");
}

function closeModal() {
  settingsMask.classList.remove("show");
  settingsMask.setAttribute("aria-hidden", "true");
}

initChapter();
