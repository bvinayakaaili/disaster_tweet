const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api/v1";
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000/ws";

export function getAuthToken(): string | null {
  if (typeof window !== "undefined") {
    return localStorage.getItem("crisis_auth_token");
  }
  return null;
}

export function setAuthToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("crisis_auth_token", token);
  }
}

export function removeAuthToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("crisis_auth_token");
    localStorage.removeItem("crisis_user_role");
    localStorage.removeItem("crisis_username");
  }
}

export function getUserRole(): string {
  if (typeof window !== "undefined") {
    return localStorage.getItem("crisis_user_role") || "Viewer";
  }
  return "Viewer";
}

export function getUsername(): string {
  if (typeof window !== "undefined") {
    return localStorage.getItem("crisis_username") || "Guest";
  }
  return "Guest";
}

async function request(endpoint: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    if (response.status === 401) {
      removeAuthToken();
    }
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || "API request failed");
  }

  return response.json();
}

export const api = {
  auth: {
    login: async (username: string, password: string) => {
      const formData = new URLSearchParams();
      formData.append("username", username);
      formData.append("password", password);

      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.detail || "Login failed");
      }

      const tokenData = await res.json();
      setAuthToken(tokenData.access_token);
      
      // Fetch user profile to cache username and role
      const profile = await request("/auth/me");
      localStorage.setItem("crisis_user_role", profile.role);
      localStorage.setItem("crisis_username", profile.username);
      
      return tokenData;
    },
    register: async (username: string, password: string, role = "Viewer") => {
      return request("/auth/register", {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      });
    },
    me: async () => {
      return request("/auth/me");
    },
  },
  posts: {
    list: async (filters: {
      category?: string;
      severity?: string;
      event_id?: number;
      source?: string;
      search?: string;
      limit?: number;
      offset?: number;
    } = {}) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          params.append(key, String(val));
        }
      });
      return request(`/posts?${params.toString()}`);
    },
    ingest: async (postData: {
      text: string;
      username: string;
      source: string;
      latitude?: number;
      longitude?: number;
      location_name?: string;
      images?: Array<{ file_path: string }>;
    }) => {
      return request("/posts/ingest", {
        method: "POST",
        body: JSON.stringify(postData),
      });
    },
    uploadImage: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/posts/upload-image`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Image upload failed");
      }
      return res.json();
    },
  },
  events: {
    list: async (filters: {
      status?: string;
      category?: string;
      severity?: string;
    } = {}) => {
      const params = new URLSearchParams();
      Object.entries(filters).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== "") {
          params.append(key, String(val));
        }
      });
      return request(`/events?${params.toString()}`);
    },
    get: async (id: number) => {
      return request(`/events/${id}`);
    },
    posts: async (id: number) => {
      return request(`/events/${id}/posts`);
    },
    update: async (id: number, data: { name?: string; severity?: string; status?: string }) => {
      return request(`/events/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
  },
  alerts: {
    list: async (acknowledged?: boolean) => {
      const url = acknowledged !== undefined ? `/alerts?acknowledged=${acknowledged}` : "/alerts";
      return request(url);
    },
    acknowledge: async (id: number) => {
      return request(`/alerts/${id}/acknowledge`, { method: "PUT" });
    },
    escalate: async (id: number) => {
      return request(`/alerts/${id}/escalate`, { method: "POST" });
    },
  },
  analytics: {
    summary: async () => {
      return request("/analytics/summary");
    },
    trends: async () => {
      return request("/analytics/trends");
    },
    distributions: async () => {
      return request("/analytics/distributions");
    },
  },
  system: {
    getMode: async () => {
      return request("/system/mode");
    },
    setMode: async (mode: string) => {
      return request("/system/mode", {
        method: "POST",
        body: JSON.stringify({ mode }),
      });
    },
  },
  getWsUrl: () => WS_BASE,
  getMediaUrl: (filePath: string) => {
    if (!filePath) return "";
    if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
      return filePath;
    }
    const backendBase = API_BASE.replace("/api/v1", "");
    const cleanPath = filePath.startsWith("/") ? filePath.substring(1) : filePath;
    return `${backendBase}/${cleanPath}`;
  }
};
