import type { User } from "../../types/api";
import { apiRequest } from "./client";

export interface RegisterInput {
  email: string;
  password: string;
  display_name: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export function fetchCurrentUser(): Promise<User> {
  return apiRequest<User>("/api/v1/me");
}

export function registerAccount(input: RegisterInput): Promise<User> {
  return apiRequest<User>("/api/v1/auth/register", { method: "POST", body: input });
}

export function loginAccount(input: LoginInput): Promise<User> {
  return apiRequest<User>("/api/v1/auth/login", { method: "POST", body: input });
}

export function loginDemoAccount(): Promise<User> {
  return apiRequest<User>("/api/v1/auth/demo", { method: "POST" });
}

export function logoutAccount(): Promise<void> {
  return apiRequest<void>("/api/v1/auth/logout", { method: "POST" });
}

export function deleteAccount(password?: string): Promise<void> {
  return apiRequest<void>("/api/v1/me", {
    method: "DELETE",
    body: { confirm: true, password: password || null },
  });
}
