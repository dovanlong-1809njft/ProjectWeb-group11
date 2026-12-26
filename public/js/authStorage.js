const SESSION_KEY = "pet_game_auth_session";

// Đọc cookie XSRF-TOKEN do Laravel cấp để gửi kèm header X-XSRF-TOKEN chống tấn công CSRF
export function getXsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

// Đảm bảo trình duyệt đã có cookie XSRF-TOKEN trước khi gửi request ghi dữ liệu (POST)
async function ensureCsrfCookie() {
  if (getXsrfToken()) return;
  try {
    await fetch("/api/me", { method: "GET", credentials: "same-origin" });
  } catch {
    // Bỏ qua lỗi mạng tạm thời, request tiếp theo sẽ báo lỗi phù hợp.
  }
}

export function buildApiHeaders(extra = {}) {
  const headers = {
    "Content-Type": "application/json",
    "X-Requested-With": "XMLHttpRequest",
    ...extra,
  };
  const xsrf = getXsrfToken();
  if (xsrf) {
    headers["X-XSRF-TOKEN"] = xsrf;
  }
  return headers;
}

// Gọi API chuẩn kèm Session Cookie, tự gắn X-XSRF-TOKEN và tự thử lại 1 lần nếu token 419 hết hạn
export async function apiFetch(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD" && !getXsrfToken()) {
    await ensureCsrfCookie();
  }

  const doFetch = () =>
    fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: buildApiHeaders(options.headers),
    });

  let response = await doFetch();
  if (response.status === 419 && method !== "GET" && method !== "HEAD") {
    await fetch("/api/me", { method: "GET", credentials: "same-origin" }).catch(() => {});
    response = await doFetch();
  }

  return response;
}

async function apiRequest(url, options = {}) {
  const response = await apiFetch(url, options);

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return { ok: response.ok && Boolean(data?.ok), status: response.status, data };
}

export function loadAuthSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (!session?.email || !session?.displayName) return null;
    return session;
  } catch {
    return null;
  }
}

function saveAuthSession(account) {
  if (!account?.email || !account?.displayName) return;
  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      id: account.id ?? null,
      email: account.email,
      displayName: account.displayName,
      role: account.role === "admin" ? "admin" : "user",
      petType: account.petType ?? null,
      uiTheme: account.uiTheme ?? "light",
      loggedInAt: Date.now(),
    })
  );
}

export function clearAuthSession() {
  localStorage.removeItem(SESSION_KEY);
}

// Đồng bộ phiên đăng nhập hiện tại với API /api/me
export async function syncAuthSession() {
  try {
    const { ok, data } = await apiRequest("/api/me", { method: "GET" });
    if (!ok) return loadAuthSession();
    if (data?.account) {
      saveAuthSession(data.account);
      return loadAuthSession();
    }
    clearAuthSession();
    localStorage.removeItem("pet_game_profile");
    return null;
  } catch {
    return loadAuthSession();
  }
}

// Gửi form Đăng ký tài khoản mới lên /api/register
export async function registerAccount({ displayName, email, password }) {
  try {
    const { ok, status, data } = await apiRequest("/api/register", {
      method: "POST",
      body: JSON.stringify({ displayName, email, password }),
    });

    if (!ok) {
      return {
        ok: false,
        status,
        field: data?.field || (status === 429 ? "status" : "email"),
        message: data?.message || (status === 429
          ? "Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút."
          : "Không thể đăng ký tài khoản."),
      };
    }

    saveAuthSession(data.account);
    return { ok: true, account: data.account };
  } catch {
    return {
      ok: false,
      field: "status",
      message: "Không kết nối được máy chủ PHP/MySQL. Hãy kiểm tra Docker hoặc web server.",
    };
  }
}

// Gửi form Đăng nhập lên /api/login
export async function loginAccount({ email, password }) {
  try {
    const { ok, status, data } = await apiRequest("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (!ok) {
      return {
        ok: false,
        status,
        field: data?.field || (status === 429 ? "status" : "password"),
        message: data?.message || (status === 429
          ? "Bạn đã thử quá nhiều lần. Vui lòng chờ 1 phút rồi đăng nhập lại."
          : "Đăng nhập thất bại."),
      };
    }

    saveAuthSession(data.account);
    return { ok: true, account: data.account };
  } catch {
    return {
      ok: false,
      field: "status",
      message: "Không kết nối được máy chủ PHP/MySQL. Hãy kiểm tra Docker hoặc web server.",
    };
  }
}

// Đăng xuất khỏi tài khoản và xóa dữ liệu phiên
export async function logoutAccount() {
  try {
    await apiRequest("/api/logout", { method: "POST" });
  } catch {
    // Ignore network errors when clearing local session.
  } finally {
    clearAuthSession();
  }
}

// Lưu loài thú mới chọn lên máy chủ /api/select-pet
export async function updateSessionPet(petType, displayName) {
  try {
    const { ok, status, data } = await apiRequest("/api/select-pet", {
      method: "POST",
      body: JSON.stringify({ petType, displayName }),
    });
    if (ok && data?.account) {
      saveAuthSession(data.account);
      return { ok: true, status, ...data };
    }
    return {
      ok: false,
      status,
      message: data?.message || (status === 401 ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại." : "Không thể lưu lựa chọn thú cưng."),
    };
  } catch {
    return { ok: false, status: 0, message: "Không thể kết nối máy chủ PHP/MySQL." };
  }
}
