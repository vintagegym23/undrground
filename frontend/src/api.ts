const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export interface ApplicationPayload {
  form: {
    fullName: string;
    age: string | number;
    gender: string;
    email: string;
    profession: string;
    phone: string;
    socialProfile: string;
  };
  quiz: Record<number | string, unknown>;
}

export interface ApplicationResponse {
  success: boolean;
  message: string;
  statusToken: string;
  applicantId: string;
}

export async function submitApplication(payload: ApplicationPayload): Promise<ApplicationResponse> {
  const res = await fetch(`${BASE_URL}/api/applications`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data.message || 'Submission failed');
    (err as Error & { code?: string; fields?: Record<string, string> }).code = data.error;
    (err as Error & { code?: string; fields?: Record<string, string> }).fields = data.fields;
    throw err;
  }

  return data;
}

export interface StatusResponse {
  fullName: string;
  status: string;
  statusLabel: string;
  appliedAt: string;
}

export async function checkStatus(token: string): Promise<StatusResponse> {
  const res = await fetch(`${BASE_URL}/api/status/${encodeURIComponent(token)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Invalid token');
  return data;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AdminLoginResponse {
  token: string;
  expiresIn: number;
  admin: AdminUser;
}

export interface AdminApplicationListItem {
  id: string;
  full_name: string;
  email: string;
  status: string;
  profession: string;
  created_at: string;
}

export interface AdminApplicationsResponse {
  data: AdminApplicationListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminApplicationDetail extends AdminApplicationListItem {
  age: number;
  gender: string;
  phone: string;
  social_profile: string;
  updated_at: string;
  quiz: Record<string, unknown> | null;
}

type ApiError = Error & {
  status?: number;
  code?: string;
};

async function readJsonSafely(res: Response) {
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}

async function adminFetch<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });

  const data = await readJsonSafely(res);

  if (!res.ok) {
    const err = new Error(data.message || 'Admin request failed') as ApiError;
    err.status = res.status;
    err.code = data.error;
    throw err;
  }

  return data as T;
}

export async function adminLogin(email: string, password: string): Promise<AdminLoginResponse> {
  const res = await fetch(`${BASE_URL}/api/auth/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await readJsonSafely(res);

  if (!res.ok) {
    const err = new Error(data.message || 'Login failed') as ApiError;
    err.status = res.status;
    err.code = data.error;
    throw err;
  }

  return data as AdminLoginResponse;
}

export function listAdminApplications(
  token: string,
  page = 1,
  limit = 100,
): Promise<AdminApplicationsResponse> {
  return adminFetch<AdminApplicationsResponse>(
    `/api/admin/applications?page=${page}&limit=${limit}`,
    token,
  );
}

export function getAdminApplication(
  token: string,
  id: string,
): Promise<AdminApplicationDetail> {
  return adminFetch<AdminApplicationDetail>(`/api/admin/applications/${encodeURIComponent(id)}`, token);
}

export function acceptApplication(
  token: string,
  id: string,
): Promise<{ success: boolean; status: string; emailSent: boolean }> {
  return adminFetch(`/api/admin/applications/${encodeURIComponent(id)}/accept`, token, { method: 'POST' });
}

export function rejectApplication(
  token: string,
  id: string,
): Promise<{ success: boolean; status: string }> {
  return adminFetch(`/api/admin/applications/${encodeURIComponent(id)}/reject`, token, { method: 'POST' });
}
