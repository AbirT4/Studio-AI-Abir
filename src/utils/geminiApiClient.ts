import {
  CornerPoint,
  EducationRow,
  GroundingSource,
  NidOcrData,
  PosTransaction,
  SqlStudioRecord,
} from '../types/studio';
import { getCurrentIdToken } from './firebaseClient';

async function postJson<T>(url: string, body: unknown, authToken?: string | null): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function canvasToJpegDataUrl(
  canvas: HTMLCanvasElement,
  _quality = 0.92
): string {
  return canvas.toDataURL('image/png');
}

export async function geminiPassportRetouch(params: {
  imageDataUrl: string;
  bgColorHex: string;
  bgColorName: string;
}): Promise<string> {
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/passport-retouch',
    params
  );
  return res.imageDataUrl;
}

export async function geminiPassportDressChange(params: {
  imageDataUrl: string;
  dressStyle: 'navy_suit' | 'black_suit' | 'white_shirt' | 'panjabi' | 'female_blazer';
  bgColorHex: string;
  bgColorName: string;
}): Promise<string> {
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/passport-dress',
    params
  );
  return res.imageDataUrl;
}

export interface GeminiIdCornersResult {
  corners: [CornerPoint, CornerPoint, CornerPoint, CornerPoint];
  rotationNeeded: 0 | 90 | 180 | 270;
}

export async function geminiDetectIdCorners(
  imageDataUrl: string,
  imageWidth?: number,
  imageHeight?: number
): Promise<GeminiIdCornersResult> {
  const res = await postJson<{
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
    rotationNeeded: 0 | 90 | 180 | 270;
  }>('/api/gemini/id-corners', { imageDataUrl, imageWidth, imageHeight });

  const pts = [res.topLeft, res.topRight, res.bottomRight, res.bottomLeft];
  const scaleDiv = pts.some((p) => Number(p.x) > 1.5 || Number(p.y) > 1.5) ? 1000 : 1;

  const corners = pts.map((p) => ({
    x: Math.max(0.001, Math.min(0.999, Number(p.x) / scaleDiv)),
    y: Math.max(0.001, Math.min(0.999, Number(p.y) / scaleDiv)),
  })) as [CornerPoint, CornerPoint, CornerPoint, CornerPoint];

  const rawRot = Number(res.rotationNeeded);
  const rotationNeeded: 0 | 90 | 180 | 270 =
    rawRot === 90 || rawRot === 180 || rawRot === 270 ? rawRot : 0;

  return { corners, rotationNeeded };
}

export async function geminiRestoreIdDocument(
  imageDataUrl: string
): Promise<string> {
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/id-restore',
    { imageDataUrl }
  );
  return res.imageDataUrl;
}

export async function geminiExtractNidOcr(params: {
  frontDataUrl?: string | null;
  backDataUrl?: string | null;
}): Promise<NidOcrData> {
  const res = await postJson<{ ocr: NidOcrData }>(
    '/api/gemini/nid-ocr',
    params
  );
  return res.ocr;
}

export async function geminiEnhanceCv(params: {
  fullName: string;
  educations: EducationRow[];
  experience: string;
  computerSkills: string;
  targetRole?: string;
}): Promise<{
  careerObjective: string;
  formattedComputerSkills: string;
  formattedLanguages: string;
}> {
  return postJson('/api/gemini/cv-enhance', params);
}

export async function geminiCleanSignature(
  imageDataUrl: string
): Promise<string> {
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/signature-clean',
    { imageDataUrl }
  );
  return res.imageDataUrl;
}

// --- New AI Features ---

export async function geminiNanoBananaImage(params: {
  prompt: string;
  sourceImageDataUrl?: string | null;
  aspectRatio: '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '1:4' | '1:8' | '4:1' | '8:1';
  imageSize: '1K' | '2K' | '4K';
  enableSearch?: boolean;
}): Promise<{
  imageDataUrl: string;
  text: string;
  groundingSources: GroundingSource[];
}> {
  return postJson('/api/gemini/image-studio', params);
}

export async function geminiOmniAnimateVideo(params: {
  imageDataUrl?: string | null;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: '5s' | '8s' | '10s';
  resolution: '720p' | '1080p';
}): Promise<{ videoDataUrl: string; mimeType: string }> {
  return postJson('/api/gemini/animate-video', params);
}

export async function geminiMultiTurnChat(params: {
  model: 'gemini-4-carbon' | 'gemini-4-neon' | 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  systemInstruction: string;
  history: Array<{ role: 'user' | 'model'; text: string }>;
  message: string;
  enableSearch?: boolean;
}): Promise<{
  reply: string;
  modelUsed: string;
  groundingSources: GroundingSource[];
}> {
  return postJson('/api/gemini/chat', params);
}

export async function geminiSearchGrounding(params: {
  query: string;
  systemInstruction?: string;
}): Promise<{
  answer: string;
  webSearchQueries: string[];
  groundingSources: GroundingSource[];
}> {
  return postJson('/api/gemini/search', params);
}

export async function geminiTranscribeAudio(params: {
  audioDataUrl: string;
  prompt?: string;
}): Promise<{ transcript: string }> {
  return postJson('/api/gemini/transcribe', params);
}

// --- Cloud SQL Persistence Helpers (Authenticated via Firebase ID Token) ---

export async function syncUserToSql(): Promise<void> {
  const token = await getCurrentIdToken();
  if (!token) return;
  await postJson('/api/sql/sync-user', {}, token);
}

export async function fetchSqlStudioRecords(): Promise<SqlStudioRecord[]> {
  const token = await getCurrentIdToken();
  if (!token) return [];
  const res = await fetch('/api/sql/records', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || 'Failed to load history.');
  return Array.isArray(data.records) ? data.records : [];
}

export async function saveSqlStudioRecord(params: {
  recordType: string;
  title: string;
  model: string;
  prompt: string;
  resultText: string;
  metadataJson?: string;
}): Promise<SqlStudioRecord | null> {
  const token = await getCurrentIdToken();
  if (!token) return null;
  const res = await postJson<{ record: SqlStudioRecord }>('/api/sql/records', params, token);
  return res.record;
}

export async function deleteSqlStudioRecord(id: number): Promise<void> {
  const token = await getCurrentIdToken();
  if (!token) return;
  const res = await fetch(`/api/sql/records/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Failed to delete record.');
  }
}

export async function saveInvoiceToSql(tx: PosTransaction): Promise<void> {
  const token = await getCurrentIdToken();
  if (!token) return;
  await postJson('/api/sql/invoices', tx, token);
}
