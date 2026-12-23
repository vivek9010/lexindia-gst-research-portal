export type LegalDocument = {
  id: string; title: string; type: string; authority: string; section: string;
  jurisdiction: string; year: number; passage: string; source: string;
  status: string; topics: string[]; area: string; reason: string;
  score?: number; matched_keywords?: string[];
};
export type Fact = { label: string; value: string };
export type Research = {
  id: string; description: string; state: string; city: string; category: string;
  status: string; facts: Fact[]; answers: Record<string,string>; results: LegalDocument[];
  created_at: string; provider: string; topics: string[]; missing: string[];
};
export const apiBase = "/backend-api";
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(apiBase + path, {
    ...options, headers: { ...(options?.body && !(options.body instanceof Blob) ? {"Content-Type":"application/json"} : {}), ...options?.headers },
    cache: "no-store"
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(typeof data.detail === "string" ? data.detail : "Unable to complete the request.");
  }
  return response.json();
}
export const post = (body: unknown): RequestInit => ({method:"POST", body:JSON.stringify(body)});
