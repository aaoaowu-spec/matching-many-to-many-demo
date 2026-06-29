let data = loadMatchingData();
let mode = "teacher";
let submitted = false;
let selectedLeft = null;
let studentLinks = [];

const body = document.body;
const readerArea = document.getElementById("readerQuestionArea");
const submitBtn = document.getElementById("submitBtn");
const headLeft = document.getElementById("readerHeadLeft");

function initPreview() {
  document.querySelectorAll('input[name="mode"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      mode = radio.value;
      submitted = false;
      renderReader();
    });
  });
  submitBtn.addEventListener("click", () => {
    if (submitted) {
      submitted = false;
      studentLinks = [];
      data.studentLinks = [];
      saveMatchingData(data);
      renderReader();
      return;
    }
    if (!studentLinks.length) {
      showToast("当前题目尚未作答，请至少完成一条匹配连线后再提交。");
      return;
    }
    submitted = true;
    data.studentLinks = studentLinks;
    saveMatchingData(data);
    renderReader();
  });
  window.addEventListener("resize", renderLines);
  renderReader();
}

function renderReader() {
  body.classList.toggle("teacher-mode", mode === "teacher");
  body.classList.toggle("student-mode", mode === "student");
  body.classList.toggle("submitted-mode", submitted);
  submitBtn.textContent = submitted ? "↻ 重新作答" : "⇧ 提交";
  headLeft.innerHTML = `<span class="small-pill">自动判题</span><span class="small-pill">计分</span>`;
  if (submitted) {
    const result = judgeLinks(data, studentLinks);
    headLeft.innerHTML += `<span class="score-badge"><span class="score-stroke">✓</span>得分：${formatScore(result.score)} 分</span>`;
  }
  readerArea.innerHTML = `
    <div class="reader-question">
      <div id="readerBoard" class="match-board display-match-board">
        ${renderInteractiveBoard()}
      </div>
      ${renderAfterBoard()}
    </div>
  `;
  bindReaderBoard();
  requestAnimationFrame(renderLines);
}

function renderInteractiveBoard() {
  const clickable = mode === "student" && !submitted;
  return `
    <div class="match-column left-match">
      ${data.leftItems.map((item) => `<button class="match-node ${clickable ? "selectable" : ""}" data-left-node="${item.no}"><span>${item.no}. ${escapeHtml(item.text)}</span><i class="port left-port"></i></button>`).join("")}
    </div>
    <svg class="line-layer" id="readerLineLayer"></svg>
    <div></div>
    <div class="match-column right-match">
      ${data.rightItems.map((item) => `<button class="match-node ${clickable ? "selectable" : ""}" data-right-node="${item.no}"><i class="port right-port"></i><span>${item.no}. ${escapeHtml(item.text)}</span></button>`).join("")}
    </div>
  `;
}

function renderAfterBoard() {
  if (mode === "teacher") {
    return `
      <div class="answer-title"><span class="spark">✦</span>答案 ︿</div>
      <div class="answer-tags">${formatAnswerTags(data.standardLinks).map((tag) => `<span class="tag">${tag}</span>`).join("")}</div>
      <div class="answer-title"><span class="spark">✦</span>解析 ︿</div>
      <div class="analysis-text">${escapeHtml(data.analysis || "解析")}</div>
    `;
  }
  if (!submitted) {
    return `<div class="hint-line" style="padding-left:34px;">点击左侧题干，再点击右侧选项完成连线；点击已有连线删除。</div>`;
  }
  const result = judgeLinks(data, studentLinks);
  return `
    <div class="legend">
      <span class="green"><i></i>正确连线</span>
      <span class="red"><i></i>错连/多连</span>
      <span class="yellow"><i></i>漏匹配</span>
    </div>
    <div class="result-stats">
      <span class="stat-pill">正确 ${result.correct.length} 条</span>
      <span class="stat-pill">错误 ${result.wrong.length} 条</span>
      <span class="stat-pill">漏匹配 ${result.missing.length} 条</span>
      <span class="stat-pill">每题干 ${formatScore(result.itemUnitScore)} 分</span>
    </div>
    <div class="answer-title"><span class="spark">✦</span>答案 ︿</div>
    <div class="answer-tags">${formatAnswerTags(data.standardLinks).map((tag) => `<span class="tag">${tag}</span>`).join("")}</div>
    <div class="answer-title"><span class="spark">✦</span>解析 ︿</div>
    <div class="analysis-text">${escapeHtml(data.analysis || "解析")}。得分按左侧题干维度计算：完全一致得该题干满分；只漏连按命中比例得分；出现错连/多连时该题干 0 分。</div>
  `;
}

function bindReaderBoard() {
  const board = document.getElementById("readerBoard");
  if (!board || mode !== "student" || submitted) return;
  board.querySelectorAll("[data-left-node]").forEach((node) => {
    node.addEventListener("click", () => {
      selectedLeft = node.dataset.leftNode;
      board.querySelectorAll(".match-node").forEach((item) => item.classList.remove("active"));
      node.classList.add("active");
    });
  });
  board.querySelectorAll("[data-right-node]").forEach((node) => {
    node.addEventListener("click", () => {
      if (!selectedLeft) return showToast("请先选择左侧题干");
      const right = node.dataset.rightNode;
      if (hasLink(studentLinks, selectedLeft, right)) {
        showToast("该左-右组合已存在，不能重复连线");
        return;
      }
      studentLinks = addLink(studentLinks, selectedLeft, right);
      selectedLeft = null;
      renderReader();
    });
  });
}

function renderLines() {
  const board = document.getElementById("readerBoard");
  const svg = document.getElementById("readerLineLayer");
  if (!board || !svg) return;
  svg.innerHTML = "";
  const box = board.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
  if (submitted && mode === "student") {
    const result = judgeLinks(data, studentLinks);
    drawLineGroup(board, svg, result.correct, "correct");
    drawLineGroup(board, svg, result.wrong, "wrong");
    drawLineGroup(board, svg, result.missing, "missing");
  } else {
    drawLineGroup(board, svg, mode === "teacher" ? data.standardLinks : studentLinks, "");
  }
}

function drawLineGroup(board, svg, links, className) {
  const box = board.getBoundingClientRect();
  links.forEach((link) => {
    const leftIndex = data.leftItems.findIndex((item) => item.no === link.left);
    const rightIndex = data.rightItems.findIndex((item) => item.no === link.right);
    const left = board.querySelectorAll(".left-match .match-node")[leftIndex];
    const right = board.querySelectorAll(".right-match .match-node")[rightIndex];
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
    if (mode === "student" && !submitted) {
      path.addEventListener("click", () => {
        studentLinks = removeLink(studentLinks, link.left, link.right);
        renderReader();
      });
    }
    svg.appendChild(path);
  });
}

function formatScore(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}

initPreview();
