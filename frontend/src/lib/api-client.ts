/**
 * Typed API client for AGEIS backend — extended with auth endpoints.
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** Standard API error response. */
export interface ApiError {
  detail: string;
  status: number;
}

/** Health check response. */
export interface HealthResponse {
  status: string;
  checks?: Record<string, string>;
}

/** Authenticated user profile. */
export interface UserResponse {
  id: string;
  email: string;
  is_active: boolean;
  is_verified: boolean;
}

/** Active session record. */
export interface SessionResponse {
  id: string;
  created_at: string;
  expires_at: string;
}

/** Generic success message. */
export interface MessageResponse {
  message: string;
}

/** Custom error class for API errors. */
export class ApiClientError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiClientError";
    this.status = status;
    this.detail = detail;
  }
}

/**
 * Core fetch wrapper with error handling.
 */
async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${path}`;

  const defaultHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    "X-CSRF-Token": "ageis",
  };

  const response = await fetch(url, {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
    credentials: "include",
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const errorBody = (await response.json()) as {
        detail?: string | Array<{ msg?: string }>;
      };
      if (typeof errorBody.detail === "string") {
        detail = errorBody.detail;
      } else if (
        Array.isArray(errorBody.detail) &&
        errorBody.detail.length > 0
      ) {
        detail = errorBody.detail
          .map((item) =>
            (item.msg ?? "Validation error").replace(/^Value error,\s*/i, "")
          )
          .join("; ");
      }
    } catch {
      // Response body wasn't JSON
    }
    throw new ApiClientError(response.status, detail);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

/**
 * Typed API client with methods for each HTTP verb.
 */
export const apiClient = {
  get<T>(path: string, options?: RequestInit): Promise<T> {
    return apiFetch<T>(path, { ...options, method: "GET" });
  },

  post<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return apiFetch<T>(path, {
      ...options,
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  put<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return apiFetch<T>(path, {
      ...options,
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  patch<T>(path: string, body?: unknown, options?: RequestInit): Promise<T> {
    return apiFetch<T>(path, {
      ...options,
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    });
  },

  delete<T>(path: string, options?: RequestInit): Promise<T> {
    return apiFetch<T>(path, { ...options, method: "DELETE" });
  },
};

// === Health ===

/** Check backend health. */
export async function checkHealth(): Promise<HealthResponse> {
  return apiClient.get<HealthResponse>("/healthz");
}

/** Check backend readiness. */
export async function checkReadiness(): Promise<HealthResponse> {
  return apiClient.get<HealthResponse>("/readyz");
}

// === Auth ===

/** Register a new account. */
export async function register(
  email: string,
  password: string
): Promise<UserResponse> {
  return apiClient.post<UserResponse>("/auth/register", { email, password });
}

/** Log in. */
export async function login(
  email: string,
  password: string
): Promise<UserResponse> {
  return apiClient.post<UserResponse>("/auth/login", { email, password });
}

/** Log out. */
export async function logout(): Promise<MessageResponse> {
  return apiClient.post<MessageResponse>("/auth/logout");
}

/** Refresh access token silently. */
export async function refreshToken(): Promise<MessageResponse> {
  return apiClient.post<MessageResponse>("/auth/refresh");
}

/** Get current user profile. */
export async function getMe(): Promise<UserResponse> {
  return apiClient.get<UserResponse>("/auth/me");
}

/** Change password. */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<MessageResponse> {
  return apiClient.post<MessageResponse>("/auth/change-password", {
    current_password: currentPassword,
    new_password: newPassword,
  });
}

/** Log out from all sessions everywhere. */
export async function logoutEverywhere(): Promise<MessageResponse> {
  return apiClient.post<MessageResponse>("/auth/logout-everywhere");
}

/** List all active sessions. */
export async function listSessions(): Promise<SessionResponse[]> {
  return apiClient.get<SessionResponse[]>("/auth/sessions");
}

/** Revoke a specific session by ID. */
export async function revokeSession(
  sessionId: string
): Promise<MessageResponse> {
  return apiClient.delete<MessageResponse>(`/auth/sessions/${sessionId}`);
}

/** Delete account permanently. */
export async function deleteAccount(): Promise<MessageResponse> {
  return apiClient.delete<MessageResponse>("/auth/account");
}

// === Tasks (Phase 3) ===

export type TaskStatus = "todo" | "in_progress" | "done" | "cancelled";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskSource = "user" | "ai_suggested";

export interface Subtask {
  id: string;
  user_id: string;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_at: string | null;
  completed_at: string | null;
  estimate_minutes: number | null;
  recurrence_rule: string | null;
  source: TaskSource;
  created_at: string;
  updated_at: string;
}

export interface Task extends Subtask {
  subtasks: Subtask[];
}

export interface CreateTaskInput {
  title: string;
  description?: string | null;
  parent_task_id?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_at?: string | null;
  estimate_minutes?: number | null;
  recurrence_rule?: string | null;
  source?: TaskSource;
}

export interface UpdateTaskInput {
  title?: string;
  description?: string | null;
  parent_task_id?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  due_at?: string | null;
  completed_at?: string | null;
  estimate_minutes?: number | null;
  recurrence_rule?: string | null;
}

export interface QuickAddDraft {
  title: string;
  description: string | null;
  priority: TaskPriority;
  due_at: string | null;
  estimate_minutes: number | null;
  recurrence_rule: string | null;
}

export interface GoalPlanStep {
  title: string;
  description: string | null;
  estimate_minutes: number;
  due_at: string | null;
  priority: TaskPriority;
}

export interface GoalPlanResponse {
  goal: string;
  steps: GoalPlanStep[];
}

export interface ReplanResponse {
  replanned_count: number;
  replanned_tasks: Task[];
}

export async function getTasks(params?: {
  view?: "all" | "today" | "upcoming" | "overdue";
  status?: TaskStatus;
  priority?: TaskPriority;
  search?: string;
  parent_task_id?: string;
  root_only?: boolean;
}): Promise<Task[]> {
  const query = new URLSearchParams();
  if (params?.view) query.append("view", params.view);
  if (params?.status) query.append("status", params.status);
  if (params?.priority) query.append("priority", params.priority);
  if (params?.search) query.append("search", params.search);
  if (params?.parent_task_id)
    query.append("parent_task_id", params.parent_task_id);
  if (params?.root_only !== undefined)
    query.append("root_only", String(params.root_only));

  const qs = query.toString();
  return apiClient.get<Task[]>(`/tasks${qs ? `?${qs}` : ""}`);
}

export async function getTask(id: string): Promise<Task> {
  return apiClient.get<Task>(`/tasks/${id}`);
}

export async function createTask(data: CreateTaskInput): Promise<Task> {
  return apiClient.post<Task>("/tasks", data);
}

export async function updateTask(
  id: string,
  data: UpdateTaskInput
): Promise<Task> {
  return apiClient.patch<Task>(`/tasks/${id}`, data);
}

export async function deleteTask(id: string): Promise<void> {
  return apiClient.delete<void>(`/tasks/${id}`);
}

export async function bulkComplete(
  taskIds: string[]
): Promise<{ completed_count: number; completed_task_ids: string[] }> {
  return apiClient.post<{
    completed_count: number;
    completed_task_ids: string[];
  }>("/tasks/bulk-complete", { task_ids: taskIds });
}

export async function parseQuickAdd(text: string): Promise<QuickAddDraft> {
  return apiClient.post<QuickAddDraft>("/tasks/quick-add/parse", { text });
}

export async function planGoal(
  goal: string,
  deadline?: string,
  totalEstimateMinutes?: number
): Promise<GoalPlanResponse> {
  return apiClient.post<GoalPlanResponse>("/tasks/plan", {
    goal,
    deadline,
    total_estimate_minutes: totalEstimateMinutes,
  });
}

export async function replanOverdue(
  taskIds?: string[]
): Promise<ReplanResponse> {
  return apiClient.post<ReplanResponse>("/tasks/replan", { task_ids: taskIds });
}

// === Chat (Phase 4) ===

export interface ConversationResponse {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count: number;
}

export interface ChatMessageResponse {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  model: string | null;
  tokens_prompt: number | null;
  tokens_completion: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface ConversationDetailResponse {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: ChatMessageResponse[];
}

/** List all conversations for current user, newest first. */
export async function listConversations(): Promise<ConversationResponse[]> {
  return apiClient.get<ConversationResponse[]>("/chat/conversations");
}

/** Get a single conversation with all its messages. */
export async function getConversation(
  id: string
): Promise<ConversationDetailResponse> {
  return apiClient.get<ConversationDetailResponse>(`/chat/conversations/${id}`);
}

/** Rename a conversation. */
export async function renameConversation(
  id: string,
  title: string
): Promise<ConversationResponse> {
  return apiClient.patch<ConversationResponse>(`/chat/conversations/${id}`, {
    title,
  });
}

/** Delete a conversation and all its messages. */
export async function deleteConversation(id: string): Promise<void> {
  return apiClient.delete<void>(`/chat/conversations/${id}`);
}

export interface ChatAttachmentPayload {
  name: string;
  content?: string;
  mime_type?: string;
  data_base64?: string;
}

export interface StreamChatOptions {
  memoryContext?: string[];
  attachments?: ChatAttachmentPayload[];
}

/**
 * Stream a chat message via SSE.
 * Calls onToken for each text chunk, onDone with metadata when complete,
 * onError on failure. Returns an AbortController to cancel the stream.
 */
export function streamChat(
  message: string,
  conversationId: string | null,
  onToken: (text: string) => void,
  onDone: (meta: { conversation_id: string; latency_ms: number }) => void,
  onError: (detail: string) => void,
  options?: StreamChatOptions
): AbortController {
  const controller = new AbortController();

  const run = async () => {
    const payload: Record<string, unknown> = {
      message,
      conversation_id: conversationId ?? undefined,
    };
    if (options?.memoryContext && options.memoryContext.length > 0) {
      payload.memory_context = options.memoryContext;
    }
    if (options?.attachments && options.attachments.length > 0) {
      payload.attachments = options.attachments;
    }
    const body = JSON.stringify(payload);

    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/chat/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": "ageis",
        },
        credentials: "include",
        body,
        signal: controller.signal,
      });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError("Connection failed. Please try again.");
      }
      return;
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = (await response.json()) as {
          detail?: string;
          error?: string;
        };
        if (typeof errBody.detail === "string" && errBody.detail) {
          detail = errBody.detail;
        } else if (typeof errBody.error === "string" && errBody.error) {
          detail = errBody.error;
        }
      } catch {
        // ignore
      }
      if (response.status === 429 && detail.startsWith("HTTP")) {
        detail = "Rate limit exceeded. Please wait a moment and try again.";
      } else if (response.status === 401) {
        detail = "Session expired. Please sign in again.";
      }
      onError(detail);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError("Stream unavailable.");
      return;
    }

    const decoder = new TextDecoder();
    let buffer = "";
    let eventType = "";

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.replace(/\r$/, "");
          if (line === "") {
            eventType = "";
          } else if (line.startsWith("event:")) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            const data = line.slice(5).trim();
            try {
              const parsed = JSON.parse(data) as Record<string, unknown>;
              if (eventType === "token") {
                onToken((parsed.text as string) ?? "");
              } else if (eventType === "done") {
                onDone(
                  parsed as { conversation_id: string; latency_ms: number }
                );
              } else if (eventType === "error") {
                onError((parsed.detail as string) ?? "AI error.");
              }
            } catch {
              // ignore malformed SSE line
            }
            eventType = "";
          }
        }
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        onError("Stream interrupted.");
      }
    } finally {
      reader.releaseLock();
    }
  };

  void run();
  return controller;
}
