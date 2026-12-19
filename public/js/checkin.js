import { PET_SKINS } from "./decorCatalog.js?v=9";

const ICON_PATHS = {
  diamond: "assets/items/diamond.png",
  coins: "assets/items/coins.png",
  food: "assets/items/food.png",
  grass: "assets/items/grass.png",
  vitamin: "assets/items/vitamin.png",
  ball: "assets/items/ball.png",
  giftbox: "assets/items/giftbox.png",
};

// Danh sách Banner Sự kiện góc trên phải (tự chạy vòng lặp mượt khi có >= 2 sự kiện)
const EVENT_BANNERS = [
  {
    id: "event7",
    title: "Sự kiện 7 ngày",
    image: "assets/items/event-banner-7d.jpg?v=2",
    mode: "event7",
  },
];

// Gom danh sách ảnh các món quà của 1 ô để xếp chồng bắt mắt (ưu tiên hiện ảnh Skin & đủ vật phẩm thật)
function getRewardIcons(item) {
  const entries = [];
  const seen = new Set();
  const pushEntry = (key, src, isSkin = false) => {
    if (!src || seen.has(key)) return;
    seen.add(key);
    entries.push({ src, isSkin });
  };

  if (item.skin && PET_SKINS[item.skin]?.image) {
    pushEntry(`skin:${item.skin}`, PET_SKINS[item.skin].image, true);
  }
  if (item.diamonds > 0) pushEntry("diamond", ICON_PATHS.diamond);
  if (item.coins > 0) pushEntry("coins", ICON_PATHS.coins);
  if (item.items && typeof item.items === "object") {
    for (const code of Object.keys(item.items)) {
      if (ICON_PATHS[code]) pushEntry(code, ICON_PATHS[code]);
    }
  }
  if (entries.length === 0) {
    const fallbackKey = item.icon && ICON_PATHS[item.icon] ? item.icon : "diamond";
    pushEntry(fallbackKey, ICON_PATHS[fallbackKey]);
  }
  return entries.slice(0, 4);
}

function createRewardIconStack(item, compact = false) {
  const icons = getRewardIcons(item);
  const wrap = document.createElement("div");
  wrap.className = compact ? "reward-icon-stack is-compact" : "reward-icon-stack";
  wrap.dataset.count = String(icons.length);

  icons.forEach((entry, idx) => {
    const img = document.createElement("img");
    img.src = entry.src;
    img.alt = "";
    img.className = `reward-stack-img stack-pos-${idx}${entry.isSkin ? " is-skin" : ""}`;
    wrap.appendChild(img);
  });
  return wrap;
}

// Quản lý Modal Điểm danh (30 ngày từ nút ĐIỂM DANH, 7 ngày từ Banner Sự kiện) & Carousel Banner
export function setupCheckinModal(state, { onClaimSuccess, onClaimError, onOpenMode } = {}) {
  const titleEl = document.getElementById("checkin-title");
  const panel7 = document.getElementById("checkin-panel-7");
  const panel30 = document.getElementById("checkin-panel-30");
  const grid7 = document.getElementById("checkin-grid-7");
  const grid30 = document.getElementById("checkin-grid-30");
  const claimBtn = document.getElementById("btn-checkin-claim");
  const feedbackEl = document.getElementById("checkin-feedback");
  const dockDotEl = document.getElementById("checkin-dot");
  const event7DotEl = document.getElementById("event7-dot");

  // Banner sự kiện góc trên phải (hỗ trợ tự chuyển vòng kèm hiệu ứng làm mờ nhẹ khi >= 2 banner)
  const bannerBtn = document.getElementById("btn-event-banner");
  const bannerImg = document.getElementById("event-banner-img");
  const bannerDotsEl = document.getElementById("event-banner-dots");
  let activeBannerIdx = 0;

  const showBannerAt = (index, animate = true) => {
    const entry = EVENT_BANNERS[index] || EVENT_BANNERS[0];
    if (!entry || !bannerImg || !bannerBtn) return;
    activeBannerIdx = index;

    if (animate) {
      bannerBtn.classList.add("is-fading");
      window.setTimeout(() => {
        bannerImg.src = entry.image;
        bannerImg.alt = entry.title;
        bannerBtn.title = `Mở ${entry.title}`;
        bannerBtn.classList.remove("is-fading");
      }, 220);
    } else {
      bannerImg.src = entry.image;
      bannerImg.alt = entry.title;
      bannerBtn.title = `Mở ${entry.title}`;
    }

    if (bannerDotsEl && EVENT_BANNERS.length > 1) {
      bannerDotsEl.querySelectorAll("span").forEach((dot, i) => {
        dot.classList.toggle("is-active", i === activeBannerIdx);
      });
    }
  };

  if (bannerBtn) {
    bannerBtn.addEventListener("click", (event) => {
      const entry = EVENT_BANNERS[activeBannerIdx] || EVENT_BANNERS[0];
      if (entry?.mode) {
        onOpenMode?.(entry.mode, event.currentTarget);
      }
    });
  }

  if (bannerDotsEl && EVENT_BANNERS.length > 1) {
    bannerDotsEl.hidden = false;
    bannerDotsEl.innerHTML = "";
    EVENT_BANNERS.forEach((_, idx) => {
      const dot = document.createElement("span");
      dot.className = idx === 0 ? "is-active" : "";
      bannerDotsEl.appendChild(dot);
    });
    window.setInterval(() => {
      if (document.hidden) return;
      showBannerAt((activeBannerIdx + 1) % EVENT_BANNERS.length, true);
    }, 4800);
  } else {
    showBannerAt(0, false);
  }

  let activeMode = "month30";
  let checkinData = null;
  let claimInFlight = false;

  const setMode = (mode) => {
    activeMode = mode === "event7" ? "event7" : "month30";
    const is7 = activeMode === "event7";
    panel7.hidden = !is7;
    panel30.hidden = is7;
    if (titleEl) {
      titleEl.textContent = is7 ? "Sự kiện 7 ngày" : "Điểm danh";
    }
    render();
  };

  const handleCellPreview = (item, isClaimed) => {
    feedbackEl.hidden = false;
    feedbackEl.textContent = isClaimed
      ? `✓ Ngày ${item.day} đã nhận: ${item.label}`
      : `🎁 Phần quà Ngày ${item.day}: ${item.label}`;
  };

  const renderEvent7 = (info) => {
    grid7.innerHTML = "";
    const rewards = info?.rewards || [];
    const claimedCount = info?.claimedCount || 0;
    const canClaim = Boolean(info?.canClaim);

    rewards.forEach((item) => {
      const isClaimed = item.day <= claimedCount;
      const isToday = canClaim && item.day === claimedCount + 1;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "checkin-card";
      if (item.special) card.classList.add("is-special");
      if (isClaimed) card.classList.add("is-claimed");
      if (isToday) card.classList.add("is-today");

      const head = document.createElement("div");
      head.className = "checkin-card-head";
      head.textContent = item.special ? `Ngày ${item.day} • QUÀ ĐẶC BIỆT` : `Ngày ${item.day}`;

      const thumb = createRewardIconStack(item, false);

      const label = document.createElement("div");
      label.className = "checkin-card-label";
      label.textContent = item.label;

      const status = document.createElement("div");
      status.className = "checkin-card-status";
      if (isClaimed) {
        status.classList.add("is-claimed");
        status.textContent = "ĐÃ NHẬN ✓";
      } else if (isToday) {
        status.classList.add("is-today");
        status.textContent = "NHẬN NGAY";
      } else {
        status.textContent = "Xem quà";
      }

      card.append(head, thumb, label, status);
      card.addEventListener("click", () => {
        if (isToday) handleClaim();
        else handleCellPreview(item, isClaimed);
      });
      grid7.appendChild(card);
    });
  };

  const renderMonth30 = (info) => {
    grid30.innerHTML = "";
    const rewards = info?.rewards || [];
    const claimedCount = info?.claimedCount || 0;
    const canClaim = Boolean(info?.canClaim);

    rewards.forEach((item) => {
      const isClaimed = item.day <= claimedCount;
      const isToday = canClaim && item.day === claimedCount + 1;

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "checkin-month-cell";
      cell.title = item.label;
      if (item.special) cell.classList.add("is-special");
      if (isClaimed) cell.classList.add("is-claimed");
      if (isToday) cell.classList.add("is-today");

      const dayEl = document.createElement("div");
      dayEl.className = "checkin-month-day";
      dayEl.textContent = `Ngày ${item.day}`;

      const thumb = createRewardIconStack(item, true);

      const foot = document.createElement("div");
      foot.className = "checkin-month-foot";
      if (isClaimed) {
        foot.classList.add("is-claimed");
        foot.textContent = "✓ Đã nhận";
      } else if (isToday) {
        foot.classList.add("is-today");
        foot.textContent = "Nhận ngay";
      } else {
        foot.textContent = item.shortLabel || item.label;
      }

      cell.append(dayEl, thumb, foot);
      cell.addEventListener("click", () => {
        if (isToday) handleClaim();
        else handleCellPreview(item, isClaimed);
      });
      grid30.appendChild(cell);
    });
  };

  const render = () => {
    if (!checkinData) {
      grid7.innerHTML = "";
      grid30.innerHTML = "";
      claimBtn.disabled = true;
      claimBtn.textContent = "KHÔNG KHẢ DỤNG";
      return;
    }
    dockDotEl?.classList.toggle("hidden", !checkinData.month30?.canClaim);
    event7DotEl?.classList.toggle("hidden", !checkinData.event7?.canClaim);
    renderEvent7(checkinData.event7);
    renderMonth30(checkinData.month30);

    const activeInfo = activeMode === "event7" ? checkinData.event7 : checkinData.month30;
    if (activeInfo.completed) {
      claimBtn.disabled = true;
      claimBtn.textContent = "ĐÃ HOÀN THÀNH";
    } else if (!activeInfo.canClaim) {
      claimBtn.disabled = true;
      claimBtn.textContent = "ĐÃ ĐIỂM DANH";
    } else {
      claimBtn.disabled = false;
      claimBtn.textContent = "ĐIỂM DANH";
    }
  };

  const handleClaim = async () => {
    if (claimInFlight || !checkinData) return;
    const activeInfo = activeMode === "event7" ? checkinData.event7 : checkinData.month30;
    if (!activeInfo?.canClaim) return;

    claimInFlight = true;
    claimBtn.disabled = true;
    try {
      const res = await state.claimCheckin(activeMode);
      if (!res?.ok) {
        feedbackEl.hidden = false;
        feedbackEl.textContent = res?.message || "Không thể điểm danh lúc này.";
        render();
        onClaimError?.(res?.message);
        return;
      }
      checkinData = res.checkin;
      feedbackEl.hidden = false;
      feedbackEl.textContent = `🎉 Nhận thành công: ${res.reward?.label || "Quà điểm danh"}!`;
      render();
      onClaimSuccess?.(res);
    } finally {
      claimInFlight = false;
    }
  };

  claimBtn.addEventListener("click", handleClaim);

  const refresh = async (mode = null) => {
    feedbackEl.hidden = true;
    feedbackEl.textContent = "";
    const res = await state.fetchCheckinStatus();
    if (res?.ok && res.checkin) {
      checkinData = res.checkin;
      if (mode) setMode(mode);
      else render();
    } else {
      checkinData = null;
      if (mode) {
        feedbackEl.hidden = false;
        feedbackEl.textContent = res?.message || "Bạn cần đăng nhập để sử dụng Điểm danh.";
        setMode(mode);
      } else {
        render();
      }
    }
  };

  return { refresh, setMode };
}
