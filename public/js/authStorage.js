const SESSION_KEY = "pet_game_auth_session";

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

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
    return null;
  } catch {
    return loadAuthSession();
  }
}

// Gửi form Đăng ký tài khoản mới lên /api/register
export async function registerAccount({ displayName, email, password }) {
  try {
    const { ok, data } = await apiRequest("/api/register", {
      method: "POST",
      body: JSON.stringify({ displayName, email, password }),
    });

    if (!ok) {
      return {
        ok: false,
        field: data?.field || "email",
        message: data?.message || "Không thể đăng ký tài khoản.",
      };
    }

    saveAuthSession(data.account);
    return { ok: true, account: data.account };
  } catch {
    return {
      ok: false,
      field: "email",
      message: "Không kết nối được máy chủ PHP/MySQL. Hãy kiểm tra Docker hoặc web server.",
    };
  }
}

// Gửi form Đăng nhập lên /api/login
export async function loginAccount({ email, password }) {
  try {
    const { ok, data } = await apiRequest("/api/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });

    if (!ok) {
      return {
        ok: false,
        field: data?.field || "email",
        message: data?.message || "Đăng nhập thất bại.",
      };
    }

    saveAuthSession(data.account);
    return { ok: true, account: data.account };
  } catch {
    return {
      ok: false,
      field: "email",
      message: "Không kết nối được máy chủ PHP/MySQL. Hãy kiểm tra Docker hoặc web server.",
    };
  }
}

// Đăng xuất khỏi tài khoản và xóa dữ liệu phiên
export async function logoutAccount() {
  clearAuthSession();
  try {
    await apiRequest("/api/logout", { method: "POST" });
  } catch {
    // Ignore network errors when clearing local session.
  }
}

// Lưu loài thú mới chọn lên máy chủ /api/select-pet
export async function updateSessionPet(petType, displayName) {
  try {
    const { ok, data } = await apiRequest("/api/select-pet", {
      method: "POST",
      body: JSON.stringify({ petType, displayName }),
    });
    if (ok && data?.account) {
      saveAuthSession(data.account);
      return data;
    }
  } catch {
    // Fallback gracefully if playing without server session.
  }
  return null;
}
