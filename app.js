let data = loadMatchingData();
let selectedLeft = null;

const promptEditor = document.getElementById("promptEditor");
const materialEditor = document.getElementById("materialEditor");
const analysisEditor = document.getElementById("analysisEditor");
const leftList = document.getElementById("leftList");
const rightList = document.getElementById("rightList");
const answerBoard = document.getElementById("answerBoard");
const connectionSummary = document.getElementById("connectionSummary");

function init() {
  promptEditor.innerHTML = renderRichEditor(data.prompt, "请输入作答提示", 'data-field="prompt"');
  materialEditor.innerHTML = renderRichEditor(data.material, "请输入材料内容", 'data-field="material"');
  analysisEditor.innerHTML = renderRichEditor(data.analysis, "请输入整题解析", 'data-field="analysis"');
  renderSublist();
  renderEditLists();
  bindSidebar();
  document.getElementById("addLeft").addEventListener("click", addLeftItem);
  document.getElementById("addRight").addEventListener("click", addRightItem);
  document.getElementById("addQuestionTop").addEventListener("click", () => showToast("当前 demo 聚焦 1 道匹配题，可继续在题干/选项中增删项"));
  document.getElementById("addQuestionBottom").addEventListener("click", () => showToast("当前 demo 聚焦 1 道匹配题，可继续在题干/选项中增删项"));
  document.getElementById("saveBtn").addEventListener("click", saveAndGo);
  window.addEventListener("resize", drawLines);
  document.getElementById("content").addEventListener("scroll", drawLines);
}

function bindSidebar() {
  document.querySelectorAll(".side-item").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.classList.contains("question-toggle")) {
        const nextExpanded = button.getAttribute("aria-expanded") !== "true";
        setQuestionSublistExpanded(nextExpanded);
      }
      const target = document.getElementById(button.dataset.target);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      document.querySelectorAll(".side-item").forEach((item) => item.classList.remove("active"));
      button.classList.add("active");
    });
  });

  document.getElementById("questionSublist").addEventListener("click", (event) => {
    const subitem = event.target.closest(".question-subitem");
    if (!subitem) return;
    const target = document.getElementById(subitem.dataset.target);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    document.querySelectorAll(".side-item").forEach((item) => item.classList.remove("active"));
    document.querySelector(".question-toggle")?.classList.add("active");
  });
}

function setQuestionSublistExpanded(expanded) {
  const toggle = document.querySelector(".question-toggle");
  const sublist = document.getElementById("questionSublist");
  toggle?.setAttribute("aria-expanded", String(expanded));
  sublist?.classList.toggle("is-collapsed", !expanded);
}

function renderSublist() {
  document.getElementById("questionSublist").innerHTML = `
    <button class="question-subitem" data-target="questions">
      <span class="drag-dots"><i></i><i></i><i></i><i></i><i></i><i></i></span>
      小题1
    </button>
  `;
}

function collectEditorData() {
  data.prompt = promptEditor.querySelector(".editable")?.innerText.trim() || "";
  data.material = materialEditor.querySelector(".editable")?.innerText.trim() || "";
  data.analysis = analysisEditor.querySelector(".editable")?.innerText.trim() || "";
  data.leftItems = [...leftList.querySelectorAll(".matching-edit-row")].map((row, index) => ({
    id: `L${index + 1}`,
    no: String(index + 1),
    text: row.querySelector(".editable")?.innerText.trim() || `题干${index + 1}`
  }));
  data.rightItems = [...rightList.querySelectorAll(".matching-edit-row")].map((row, index) => ({
    id: `R${index + 1}`,
    no: String.fromCharCode(65 + index),
    text: row.querySelector(".editable")?.innerText.trim() || `选项${index + 1}`
  }));
  const leftNos = new Set(data.leftItems.map((item) => item.no));
  const rightNos = new Set(data.rightItems.map((item) => item.no));
  data.standardLinks = data.standardLinks.filter((link) => leftNos.has(link.left) && rightNos.has(link.right));
}

function renderEditLists() {
  leftList.innerHTML = data.leftItems.map((item, index) => `
    <div class="matching-edit-row" data-no="${item.no}">
      <span class="seq-badge">${index + 1}</span>
      ${renderRichEditor(item.text, "请输入题干内容")}
      <button class="delete-link" data-delete-left="${item.no}">删除</button>
    </div>
  `).join("");
  rightList.innerHTML = data.rightItems.map((item, index) => `
    <div class="matching-edit-row" data-no="${item.no}">
      <span class="seq-badge">${String.fromCharCode(65 + index)}</span>
      ${renderRichEditor(item.text, "请输入选项内容")}
      <button class="delete-link" data-delete-right="${item.no}">删除</button>
    </div>
  `).join("");

  leftList.querySelectorAll("[data-delete-left]").forEach((button) => {
    button.addEventListener("click", () => deleteLeft(button.dataset.deleteLeft));
  });
  rightList.querySelectorAll("[data-delete-right]").forEach((button) => {
    button.addEventListener("click", () => deleteRight(button.dataset.deleteRight));
  });
  renderBoard();
}

function addLeftItem() {
  collectEditorData();
  const no = String(data.leftItems.length + 1);
  data.leftItems.push({ id: `L${no}`, no, text: "" });
  selectedLeft = null;
  renderEditLists();
}

function addRightItem() {
  collectEditorData();
  const no = String.fromCharCode(65 + data.rightItems.length);
  data.rightItems.push({ id: `R${no}`, no, text: "" });
  selectedLeft = null;
  renderEditLists();
}

function deleteLeft(no) {
  if (data.leftItems.length <= 1) return showToast("至少保留 1 个题干");
  collectEditorData();
  const remainItems = data.leftItems.filter((item) => item.no !== no);
  const leftNoMap = new Map();
  data.leftItems = remainItems.map((item, index) => {
    const newNo = String(index + 1);
    leftNoMap.set(item.no, newNo);
    return { ...item, no: newNo, id: `L${newNo}` };
  });

  const validLeft = new Set(data.leftItems.map((item) => item.no));
  const validRight = new Set(data.rightItems.map((item) => item.no));
  data.standardLinks = uniqueLinks(data.standardLinks
    .filter((link) => link.left !== no)
    .map((link) => ({ ...link, left: leftNoMap.get(link.left) || link.left }))
    .filter((link) => validLeft.has(link.left) && validRight.has(link.right)));
  data.studentLinks = [];
  selectedLeft = null;
  renderEditLists();
}

function deleteRight(no) {
  if (data.rightItems.length <= 1) return showToast("至少保留 1 个选项");
  collectEditorData();
  const remainItems = data.rightItems.filter((item) => item.no !== no);
  const rightNoMap = new Map();
  data.rightItems = remainItems.map((item, index) => {
    const newNo = String.fromCharCode(65 + index);
    rightNoMap.set(item.no, newNo);
    return { ...item, no: newNo, id: `R${index + 1}` };
  });

  const validLeft = new Set(data.leftItems.map((item) => item.no));
  const validRight = new Set(data.rightItems.map((item) => item.no));
  data.standardLinks = uniqueLinks(data.standardLinks
    .filter((link) => link.right !== no)
    .map((link) => ({ ...link, right: rightNoMap.get(link.right) || link.right }))
    .filter((link) => validLeft.has(link.left) && validRight.has(link.right)));
  data.studentLinks = [];
  selectedLeft = null;
  renderEditLists();
}

function renumberLinks() {
  const validLeft = new Set(data.leftItems.map((item) => item.no));
  const validRight = new Set(data.rightItems.map((item) => item.no));
  data.standardLinks = uniqueLinks(data.standardLinks.filter((link) => validLeft.has(link.left) && validRight.has(link.right)));
  data.studentLinks = [];
  selectedLeft = null;
}

function renderBoard() {
  collectEditorData();
  answerBoard.innerHTML = `
    <div class="match-column left-match compact-match-column">
      ${data.leftItems.map((item) => `<button class="match-node match-token selectable" data-left-node="${item.no}" title="${escapeHtml(item.text || `题干${item.no}`)}"><span>${item.no}</span><i class="port left-port"></i></button>`).join("")}
    </div>
    <svg class="line-layer" id="lineLayer"></svg>
    <div></div>
    <div class="match-column right-match compact-match-column">
      ${data.rightItems.map((item) => `<button class="match-node match-token selectable" data-right-node="${item.no}" title="${escapeHtml(item.text || `选项${item.no}`)}"><i class="port right-port"></i><span>${item.no}</span></button>`).join("")}
    </div>
  `;
  answerBoard.querySelectorAll("[data-left-node]").forEach((node) => {
    node.addEventListener("click", () => {
      selectedLeft = node.dataset.leftNode;
      answerBoard.querySelectorAll(".match-node").forEach((item) => item.classList.remove("active"));
      node.classList.add("active");
    });
  });
  answerBoard.querySelectorAll("[data-right-node]").forEach((node) => {
    node.addEventListener("click", () => {
      if (!selectedLeft) return showToast("请先选择左侧题干序号");
      const right = node.dataset.rightNode;
      if (hasLink(data.standardLinks, selectedLeft, right)) {
        showToast("该左-右组合已存在，不能重复连线");
        return;
      }
      data.standardLinks = addLink(data.standardLinks, selectedLeft, right);
      selectedLeft = null;
      renderBoard();
    });
  });
  renderConnectionSummary();
  requestAnimationFrame(drawLines);
}

function renderConnectionSummary() {
  if (!data.standardLinks.length) {
    connectionSummary.innerHTML = `<span class="hint-line">暂无连线，请配置标准答案</span>`;
    return;
  }
  connectionSummary.innerHTML = `
    <span class="answer-title" style="margin:0 6px 0 0;"><span class="spark">✦</span>已连接关系</span>
    ${data.standardLinks.map((link) => `<span class="tag">${link.left}-${link.right}<button title="删除连线" data-remove-link="${link.left}-${link.right}">×</button></span>`).join("")}
  `;
  connectionSummary.querySelectorAll("[data-remove-link]").forEach((button) => {
    button.addEventListener("click", () => {
      const [left, right] = button.dataset.removeLink.split("-");
      data.standardLinks = removeLink(data.standardLinks, left, right);
      renderBoard();
    });
  });
}

function drawLines() {
  const svg = document.getElementById("lineLayer");
  if (!svg || !answerBoard) return;
  svg.innerHTML = "";
  const boardBox = answerBoard.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${boardBox.width} ${boardBox.height}`);
  data.standardLinks.forEach((link) => {
    const leftNode = answerBoard.querySelector(`[data-left-node="${link.left}"]`);
    const rightNode = answerBoard.querySelector(`[data-right-node="${link.right}"]`);
    if (!leftNode || !rightNode) return;
    const l = leftNode.getBoundingClientRect();
    const r = rightNode.getBoundingClientRect();
    const x1 = l.right - boardBox.left;
    const y1 = l.top + l.height / 2 - boardBox.top;
    const x2 = r.left - boardBox.left;
    const y2 = r.top + r.height / 2 - boardBox.top;
    const mid = (x2 - x1) * 0.42;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M ${x1} ${y1} C ${x1 + mid} ${y1}, ${x2 - mid} ${y2}, ${x2} ${y2}`);
    path.addEventListener("click", () => {
      data.standardLinks = removeLink(data.standardLinks, link.left, link.right);
      renderBoard();
    });
    svg.appendChild(path);
  });
}

function saveAndGo() {
  collectEditorData();
  const validation = validateStandardLinks(data);
  if (!validation.ok) return showToast(validation.message);
  saveMatchingData(data);
  showToast("已保存");
  setTimeout(() => {
    location.href = "chapter-editor.html";
  }, 350);
}

init();
