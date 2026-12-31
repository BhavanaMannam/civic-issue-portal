export type UserRole = 'Citizen' | 'FieldOfficer' | 'Admin';

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  department?: string | null;
  wardId?: number | null;
  wardName?: string | null;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: UserProfile;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phone?: string | null;
  password: string;
  wardId?: number | null;
}

export interface OfficerSummary {
  id: number;
  fullName: string;
  email: string;
  department?: string | null;
  activeAssignedCount: number;
  resolvedCount: number;
}
