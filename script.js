const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSuWr3Odo4JD3UKPeHOzueuqQSQ5NSSR4Z9W33J97Xon_QM8PPOXIewB2Wvb4sa6JLbtW0jAWF9fyvL/pub?output=csv";

// Google Sheets có thể xuất ô chứa dấu phẩy, dấu nháy hoặc xuống dòng.
function parseCSV(csv) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];

    if (char === '"') {
      if (quoted && csv[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (char === "\r" && csv[i + 1] === "\n") i++;
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function getEmbedUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol)) return null;

  const host = url.hostname.toLowerCase();
  const youtubeHosts = [
    "youtube.com", "www.youtube.com", "m.youtube.com",
    "youtube-nocookie.com", "www.youtube-nocookie.com",
  ];
  const isShortLink = host === "youtu.be" || host === "www.youtu.be";
  if (!isShortLink && !youtubeHosts.includes(host)) return url.href;

  const parts = url.pathname.split("/").filter(Boolean);
  let videoId;
  if (isShortLink) {
    videoId = parts[0];
  } else if (parts[0] === "watch") {
    videoId = url.searchParams.get("v");
  } else if (["embed", "shorts", "live", "v"].includes(parts[0])) {
    videoId = parts[1];
  }
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) return null;

  const embed = new URL(`https://www.youtube.com/embed/${videoId}`);
  const time = url.searchParams.get("start") || url.searchParams.get("t");
  const match = time?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  const seconds = /^\d+$/.test(time || "")
    ? Number(time)
    : match
      ? Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)
      : 0;
  if (Number.isSafeInteger(seconds) && seconds > 0) {
    embed.searchParams.set("start", seconds);
  }
  return embed.href;
}

fetch(SHEET_URL)
  .then((res) => {
    if (!res.ok) throw new Error("Không tải được Google Sheet.");
    return res.text();
  })
  .then((csv) => {
    const rows = parseCSV(csv).slice(1);
    const container = document.getElementById("experiment-list");

    let hasData = false;
    let currentViewer = null; // iframe đang mở
    let count = 0;

    rows.forEach((cols) => {
      const active = cols[0]?.trim().toUpperCase();
      const title = cols[1]?.trim();
      const iframeUrl = getEmbedUrl(cols[2]?.trim());

      if (active === "TRUE" && iframeUrl) {
        hasData = true;
        count++;

        const item = document.createElement("div");
        item.className = "experiment";

        const isYouTube = new URL(iframeUrl).hostname === "www.youtube.com";
        const contentType = isYouTube ? "video" : "thí nghiệm";
        const heading = document.createElement("h2");
        heading.textContent = `${count}. ${title || "Chưa có tên"}`;
        const button = document.createElement("button");
        button.className = "open-btn";
        button.textContent = `Mở ${contentType}`;
        button.dataset.closedLabel = button.textContent;
        button.setAttribute("aria-expanded", "false");
        item.append(heading, button);

        button.addEventListener("click", () => {
          // Nếu đang mở cùng bài → đóng lại
          if (currentViewer && currentViewer.parentElement === item) {
            currentViewer.remove();
            currentViewer = null;

            button.textContent = button.dataset.closedLabel;
            button.classList.remove("active");
            button.setAttribute("aria-expanded", "false");
            return;
          }

          // Xoá iframe cũ nếu có
          if (currentViewer) {
            document.querySelectorAll(".open-btn").forEach((btn) => {
              btn.textContent = btn.dataset.closedLabel;
              btn.classList.remove("active");
              btn.setAttribute("aria-expanded", "false");
            });

            currentViewer.remove();
          }

          const viewer = document.createElement("div");
          viewer.className = "viewer";
          const frameContainer = document.createElement("div");
          frameContainer.className = "responsive-iframe";
          const iframe = document.createElement("iframe");
          iframe.src = iframeUrl;
          iframe.title = title || "Thí nghiệm Vật lý";
          iframe.loading = "lazy";
          iframe.allowFullscreen = true;
          iframe.referrerPolicy = "strict-origin-when-cross-origin";
          if (isYouTube) {
            iframe.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share";
          }
          frameContainer.appendChild(iframe);
          viewer.appendChild(frameContainer);

          if (isYouTube) {
            const fallback = document.createElement("a");
            fallback.href = `https://www.youtube.com/watch?v=${new URL(iframeUrl).pathname.split("/").pop()}`;
            fallback.textContent = "Mở trên YouTube nếu video không phát được";
            fallback.target = "_blank";
            fallback.rel = "noopener noreferrer";
            viewer.appendChild(fallback);
          }

          item.appendChild(viewer);
          currentViewer = viewer;

          button.textContent = `Đóng ${contentType}`;
          button.classList.add("active");
          button.setAttribute("aria-expanded", "true");

          // Scroll nhẹ xuống cho đẹp
          viewer.scrollIntoView({ behavior: "smooth" });
        });

        container.appendChild(item);
      }
    });

    if (!hasData) {
      container.innerHTML = "<p>Hiện chưa có thí nghiệm nào được bật.</p>";
    }
  })
  .catch(() => {
    document.getElementById("experiment-list").innerHTML =
      "<p>Không tải được dữ liệu.</p>";
  });
