import { request } from "./client";
import type { MediaAsset } from "./types";

/** ImgBB-backed media library. */

export async function listMedia(page = 1, search?: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (search) params.set("search", search);

  const { data, meta } = await request<MediaAsset[]>(`/admin/media?${params.toString()}`, {
    method: "GET",
  });

  return {
    items: data,
    meta: meta ?? { page: 1, limit: data.length, total: data.length, totalPages: 1 },
  };
}

/** `image` accepts a raw base64 string or a full `data:image/...;base64,` uri. */
export async function uploadMedia(input: {
  image: string;
  name?: string;
  mimeType?: string;
  folder?: string;
}) {
  const { data } = await request<MediaAsset>("/admin/media", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data;
}

export async function uploadMediaFromUrl(url: string, name?: string) {
  const { data } = await request<MediaAsset>("/admin/media/from-url", {
    method: "POST",
    body: JSON.stringify({ url, name }),
  });
  return data;
}

export async function deleteMedia(id: string) {
  await request<unknown>(`/admin/media/${id}`, { method: "DELETE" });
}
