const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(require.resolve("../script.js"), "utf8");
const videoId = "AbCdEf123_-";
const embedUrl = `https://www.youtube.com/embed/${videoId}`;

function loadScript(overrides = {}) {
  const context = vm.createContext({
    URL,
    fetch: () => new Promise(() => {}),
    ...overrides,
  });
  vm.runInContext(source, context);
  return context;
}

test("converts watch, share, mobile, Shorts, Live and embed URLs", () => {
  const { getEmbedUrl } = loadScript();
  for (const link of [
    `https://www.youtube.com/watch?v=${videoId}&list=ignored`,
    `https://youtube.com/watch?v=${videoId}`,
    `https://m.youtube.com/watch?v=${videoId}`,
    `https://youtu.be/${videoId}?si=share-token`,
    `https://www.youtube.com/shorts/${videoId}`,
    `https://www.youtube.com/live/${videoId}`,
    embedUrl,
    `https://www.youtube-nocookie.com/embed/${videoId}`,
  ]) {
    assert.equal(getEmbedUrl(link), embedUrl, link);
  }
});

test("converts timestamps without accepting arbitrary player parameters", () => {
  const { getEmbedUrl } = loadScript();
  for (const [time, seconds] of [["90", 90], ["90s", 90], ["1m30s", 90], ["1h2m3s", 3723]]) {
    assert.equal(getEmbedUrl(`https://youtu.be/${videoId}?t=${time}`), `${embedUrl}?start=${seconds}`);
  }
  assert.equal(getEmbedUrl(`${embedUrl}?start=42&autoplay=1`), `${embedUrl}?start=42`);
  assert.equal(getEmbedUrl(`https://youtu.be/${videoId}?t=invalid`), embedUrl);
});

test("keeps existing simulation URLs and rejects invalid or unsafe URLs", () => {
  const { getEmbedUrl } = loadScript();
  for (const link of [
    "https://www.geogebra.org/material/iframe/id/vz8p4nug/width/1095/height/617",
    "https://phet.colorado.edu/sims/html/gas-properties/latest/gas-properties_all.html?locale=vi",
    "https://vascak.cz/data/android/physicsatschool/template.php?f=ele_ac_rlc&l=bg",
    `https://youtube.com.example.org/watch?v=${videoId}`,
  ]) assert.equal(getEmbedUrl(link), link);
  for (const link of [undefined, "", "invalid", "javascript:alert(1)", "data:text/html,test",
    "https://youtube.com/watch?v=invalid", "https://youtube.com/playlist?list=test",
    "https://youtube.com/@channel"]) {
    assert.equal(getEmbedUrl(link), null);
  }
});

test("parses Sheets CSV containing commas, escaped quotes and multiline cells", () => {
  const { parseCSV } = loadScript();
  const csv = '\uFEFFactive,title,iframe_url,note\r\nTRUE,"Mạch R, L, C",https://example.org/,"Ghi ""chú""\nDòng 2"\r\nTRUE,,,\r\n';
  assert.deepEqual(JSON.parse(JSON.stringify(parseCSV(csv))), [
    ["\uFEFFactive", "title", "iframe_url", "note"],
    ["TRUE", "Mạch R, L, C", "https://example.org/", 'Ghi "chú"\nDòng 2'],
    ["TRUE", "", "", ""],
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(parseCSV("a,b\n1,2"))), [["a", "b"], ["1", "2"]]);
});

// A small DOM substitute exercises the page's events without fetching remote media.
class Element {
  constructor(tagName) {
    this.tagName = tagName;
    this.children = [];
    this.dataset = {};
    this.attributes = {};
    this.events = {};
    this.className = "";
    this.classList = {
      add: (name) => { this.className += ` ${name}`; },
      remove: (name) => {
        this.className = this.className.split(" ").filter((part) => part !== name).join(" ");
      },
    };
  }
  append(...children) { children.forEach((child) => this.appendChild(child)); }
  appendChild(child) { child.parentElement = this; this.children.push(child); }
  remove() {
    this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
    this.parentElement = null;
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.events[name] = handler; }
  scrollIntoView() {}
}

async function render(csv, ok = true) {
  const container = new Element("main");
  loadScript({
    fetch: async () => ({ ok, text: async () => csv }),
    document: {
      getElementById: () => container,
      createElement: (tag) => new Element(tag),
      querySelectorAll: () => container.children.map((item) => item.children[1]),
    },
  });
  await new Promise(setImmediate);
  return container;
}

test("renders CSV titles literally, filters rows, and switches and closes viewers", async () => {
  const page = await render([
    "active,title,iframe_url,note",
    `TRUE,"Mạch R, L, C",https://youtu.be/${videoId},`,
    'TRUE,<img src=x onerror=alert(1)>,https://example.org/simulation,',
    `TRUE,Same video,https://youtu.be/${videoId},`,
    `FALSE,Hidden,https://youtu.be/${videoId},`,
    "TRUE,Invalid,javascript:alert(1),",
    "TRUE,,,",
  ].join("\r\n"));
  assert.equal(page.children.length, 3);
  const [first, simulation, duplicate] = page.children;
  assert.equal(first.children[0].textContent, "1. Mạch R, L, C");
  assert.equal(simulation.children[0].textContent, "2. <img src=x onerror=alert(1)>");
  const firstButton = first.children[1];
  firstButton.events.click();
  const firstFrame = first.children[2].children[0].children[0];
  assert.equal(firstFrame.src, embedUrl);
  assert.equal(firstFrame.allowFullscreen, true);
  assert.equal(firstFrame.referrerPolicy, "strict-origin-when-cross-origin");
  assert.equal(first.children[2].children[1].href, `https://www.youtube.com/watch?v=${videoId}`);
  assert.equal(firstButton.attributes["aria-expanded"], "true");

  duplicate.children[1].events.click();
  assert.equal(first.children.length, 2);
  assert.equal(firstButton.textContent, "Mở video");
  assert.equal(duplicate.children.length, 3);

  simulation.children[1].events.click();
  assert.equal(duplicate.children.length, 2);
  assert.equal(simulation.children[2].children[0].children[0].src, "https://example.org/simulation");
  assert.equal(simulation.children[1].textContent, "Đóng thí nghiệm");
  simulation.children[1].events.click();
  assert.equal(simulation.children.length, 2);
  assert.equal(simulation.children[1].attributes["aria-expanded"], "false");
});

test("shows empty and HTTP error messages", async () => {
  assert.match((await render("active,title,iframe_url,note\nTRUE,,,")).innerHTML, /chưa có thí nghiệm/);
  assert.match((await render("Server error", false)).innerHTML, /Không tải được dữ liệu/);
});
