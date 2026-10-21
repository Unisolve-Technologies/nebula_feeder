export type AdminRole = "super_admin" | "admin" | "staff";

export interface AdminProfile {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
  /** e.g. hosts.view, hosts.review */
  permissions: string[];
}

export interface AdminLoginInput {
  email: string;
  password: string;
}

export interface AdminLoginResult {
  accessToken: string;
  /** Opaque, single-use. */
  refreshToken: string;
  /** Access token lifetime in seconds. */
  expiresIn: number;
  admin: AdminProfile;
}
