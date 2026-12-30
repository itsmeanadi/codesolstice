import type { ProjectDetail, ProjectStatus, ProjectSummary } from "../../types/api";
import { apiRequest } from "./client";

export interface CreateProjectInput {
  title: string;
  original_prompt: string;
}

export interface UpdateProjectInput {
  title?: string;
  objective?: string;
  status?: ProjectStatus;
}

export function listProjects(params?: {
  includeArchived?: boolean;
  search?: string;
}): Promise<ProjectSummary[]> {
  const qs = new URLSearchParams();
  if (params?.includeArchived) {
    qs.set("include_archived", "true");
  }
  if (params?.search && params.search.trim()) {
    qs.set("search", params.search.trim());
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return apiRequest<ProjectSummary[]>(`/api/v1/projects${suffix}`);
}

export function createProject(input: CreateProjectInput): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>("/api/v1/projects", { method: "POST", body: input });
}

export function getProject(projectId: string): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>(`/api/v1/projects/${projectId}`);
}

export function updateProject(
  projectId: string,
  input: UpdateProjectInput,
): Promise<ProjectDetail> {
  return apiRequest<ProjectDetail>(`/api/v1/projects/${projectId}`, {
    method: "PATCH",
    body: input,
  });
}

export function deleteProject(projectId: string): Promise<void> {
  return apiRequest<void>(`/api/v1/projects/${projectId}`, { method: "DELETE" });
}
