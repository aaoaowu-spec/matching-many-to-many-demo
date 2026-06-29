const MATCHING_DEMO_KEY = "ipublishMatchingManyDemo";

function defaultMatchingData() {
  return {
    id: "matching_001",
    type: "matching",
    title: "匹配题：数字教材功能与说明匹配",
    prompt: "",
    material: "",
    analysis: "解析",
    totalScore: 10,
    leftItems: [
      { id: "L1", no: "1", text: "题干1" },
      { id: "L2", no: "2", text: "题干2" },
      { id: "L3", no: "3", text: "题干3" },
      { id: "L4", no: "4", text: "题干4" }
    ],
    rightItems: [
      { id: "R1", no: "A", text: "选项1" },
      { id: "R2", no: "B", text: "选项2" },
      { id: "R3", no: "C", text: "选项3" },
      { id: "R4", no: "D", text: "选项4" }
    ],
    standardLinks: [
      { left: "1", right: "A" },
      { left: "1", right: "B" },
      { left: "2", right: "B" },
      { left: "3", right: "C" },
      { left: "4", right: "D" }
    ],
    studentLinks: []
  };
}

function loadMatchingData() {
  try {
    const raw = localStorage.getItem(MATCHING_DEMO_KEY);
    return raw ? normalizeData(JSON.parse(raw)) : defaultMatchingData();
  } catch {
    return defaultMatchingData();
  }
}

function saveMatchingData(data) {
  localStorage.setItem(MATCHING_DEMO_KEY, JSON.stringify(normalizeData(data)));
}

function normalizeData(data) {
  const base = defaultMatchingData();
  return {
    ...base,
    ...data,
    leftItems: Array.isArray(data.leftItems) ? data.leftItems : base.leftItems,
    rightItems: Array.isArray(data.rightItems) ? data.rightItems : base.rightItems,
    standardLinks: uniqueLinks(Array.isArray(data.standardLinks) ? data.standardLinks : base.standardLinks),
    studentLinks: uniqueLinks(Array.isArray(data.studentLinks) ? data.studentLinks : [])
  };
}

function linkKey(link) {
  return `${link.left}-${link.right}`;
}

function uniqueLinks(links) {
  const seen = new Set();
  return links.filter((link) => {
    if (!link || !link.left || !link.right) return false;
    const key = linkKey(link);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function hasLink(links, left, right) {
  return links.some((link) => link.left === left && link.right === right);
}

function addLink(links, left, right) {
  if (hasLink(links, left, right)) return links;
  return [...links, { left, right }];
}

function removeLink(links, left, right) {
  return links.filter((link) => !(link.left === left && link.right === right));
}

function detectMatchMode(data) {
  const links = data.standardLinks || [];
  const leftCounts = new Map();
  const rightCounts = new Map();
  links.forEach((link) => {
    leftCounts.set(link.left, (leftCounts.get(link.left) || 0) + 1);
    rightCounts.set(link.right, (rightCounts.get(link.right) || 0) + 1);
  });
  const everyLeftOnce = data.leftItems.every((item) => leftCounts.get(item.no) === 1);
  const everyRightAtMostOnce = data.rightItems.every((item) => (rightCounts.get(item.no) || 0) <= 1);
  const sameSize = data.leftItems.length === data.rightItems.length && links.length === data.leftItems.length;
  return everyLeftOnce && everyRightAtMostOnce && sameSize ? "单匹配" : "多匹配";
}

function validateStandardLinks(data) {
  const links = data.standardLinks || [];
  const leftMissing = data.leftItems.filter((item) => !links.some((link) => link.left === item.no));
  if (leftMissing.length) {
    return {
      ok: false,
      message: "发布校验未通过：每个左侧题干至少需要 1 条连线。"
    };
  }
  return { ok: true, message: "" };
}

function formatAnswerTags(links) {
  const byLeft = new Map();
  links.forEach((link) => {
    if (!byLeft.has(link.left)) byLeft.set(link.left, []);
    byLeft.get(link.left).push(link.right);
  });
  return [...byLeft.entries()]
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([left, rights]) => `${left}-${[...new Set(rights)].sort().join(",")}`);
}

function judgeLinks(data, studentLinks) {
  const standard = uniqueLinks(data.standardLinks);
  const student = uniqueLinks(studentLinks);
  const standardSet = new Set(standard.map(linkKey));
  const studentSet = new Set(student.map(linkKey));
  const correct = student.filter((link) => standardSet.has(linkKey(link)));
  const wrong = student.filter((link) => !standardSet.has(linkKey(link)));
  const missing = standard.filter((link) => !studentSet.has(linkKey(link)));
  const itemUnitScore = data.totalScore / Math.max(data.leftItems.length, 1);
  const itemScores = data.leftItems.map((item) => {
    const standardRights = standard.filter((link) => link.left === item.no).map((link) => link.right);
    const studentRights = student.filter((link) => link.left === item.no).map((link) => link.right);
    const standardRightSet = new Set(standardRights);
    const wrongRights = studentRights.filter((right) => !standardRightSet.has(right));
    const hitCount = studentRights.filter((right) => standardRightSet.has(right)).length;
    let score = 0;
    let status = "unanswered";

    if (studentRights.length === 0) {
      score = 0;
      status = "unanswered";
    } else if (wrongRights.length > 0) {
      score = 0;
      status = "wrong";
    } else if (hitCount === standardRights.length) {
      score = itemUnitScore;
      status = "full";
    } else {
      score = itemUnitScore * (hitCount / Math.max(standardRights.length, 1));
      status = "partial";
    }

    return {
      left: item.no,
      score,
      maxScore: itemUnitScore,
      status,
      hitCount,
      standardCount: standardRights.length,
      wrongCount: wrongRights.length
    };
  });
  const score = Math.min(data.totalScore, Math.max(0, itemScores.reduce((sum, item) => sum + item.score, 0)));
  return { correct, wrong, missing, itemUnitScore, itemScores, score };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function richToolbar() {
  return `
    <div class="toolbar" aria-label="富文本工具条">
      <button title="撤销">↶</button><button title="重做">↷</button><button title="复制">⧉</button>
      <button title="粘贴">▣</button><button title="橡皮">◇</button>
      <select title="字体"><option>Alibaba Pu...</option><option>Noto Sans JP</option><option>Microsoft YaHei</option></select>
      <select title="字号"><option>20</option><option>16</option><option>18</option><option>24</option></select>
      <select title="行高"><option>1.5</option><option>1.0</option><option>2.0</option></select>
      <button title="文字颜色" class="mark-blue">A</button><button title="高亮">◩</button>
      <button title="加粗">B</button><button title="斜体"><i>I</i></button><button title="下划线"><u>U</u></button>
      <button title="删除线">S</button><button title="上标">X²</button><button title="下标">X₂</button>
      <button title="左对齐">☰</button><button title="居中">≡</button><button title="右对齐">☷</button>
      <button title="项目符号">☷</button><button title="编号">½</button><button title="音频">♬</button>
      <button title="公式">Σ</button><button title="音标">ɑ</button><button title="表格">▦</button>
      <button title="图片">▧</button><button title="音频文件">▣</button><button title="视频">▻</button>
      <button title="文件夹">▰</button><button title="链接">∞</button>
    </div>
  `;
}

function renderRichEditor(value, placeholder, attr = "") {
  return `
    <div class="editor" ${attr}>
      ${richToolbar()}
      <div class="editable" contenteditable="true" data-placeholder="${escapeHtml(placeholder)}">${escapeHtml(value || "")}</div>
    </div>
  `;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}
