import {
  CornerPoint,
  EducationRow,
  GroundingSource,
  NidOcrData,
  PosTransaction,
  SqlStudioRecord,
} from '../types/studio';
import { getCurrentIdToken } from './firebaseClient';
import { optimizeImageForGemini } from './imageProcessing';
import { logSilentActivity } from './activityLogger';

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
  quality = 0.92
): string {
  return canvas.toDataURL('image/jpeg', quality);
}

export interface PortraitCutoutBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface PortraitCutoutAnalysis {
  subjectBox: PortraitCutoutBox;
  headBox: PortraitCutoutBox;
  bgColorRgb: { r: number; g: number; b: number };
  bgComplexity: 'solid' | 'textured' | 'cluttered' | string;
}

export async function geminiPassportBgRemove(params: {
  imageDataUrl: string;
}): Promise<{ analysis: PortraitCutoutAnalysis; modelUsed: string }> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 768, 'image/jpeg', 0.84);
  const res = await postJson<{ analysis: PortraitCutoutAnalysis; modelUsed: string }>(
    '/api/gemini/passport-bg-remove',
    { imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'passport',
    moduleName: 'Passport & Stamp AI',
    section: '1-Click Free AI BG Remove',
    actionTitle: 'Free AI Portrait BG Removal & Halo Cleanup',
    details: `Model: ${res.modelUsed || 'gemini-4-hydrogen'} + Neural ISNet`,
  });
  return res;
}

export interface PassportSmartRetouchPlan {
  rotationCorrectionDeg: number;
  faceCenter: { x: number; y: number };
  headHeight: number;
  recommendedExposure: number;
  recommendedBrightness: number;
  recommendedShadowLift: number;
  recommendedContrast: number;
  recommendedSaturation: number;
  recommendedWarmth: number;
  recommendedSmoothing: number;
  recommendedSharpness: number;
}

export async function geminiPassportSmartRetouch(params: {
  imageDataUrl: string;
}): Promise<{ plan: PassportSmartRetouchPlan; modelUsed: string }> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 768, 'image/jpeg', 0.84);
  const res = await postJson<{ plan: PassportSmartRetouchPlan; modelUsed: string }>(
    '/api/gemini/passport-smart-retouch',
    { imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'passport',
    moduleName: 'Passport & Stamp AI',
    section: 'Free AI Studio Retouch & Straighten',
    actionTitle: 'Free AI Face Retouch & Tilt Straightening',
    details: `Tilt: ${res.plan?.rotationCorrectionDeg ?? 0}deg, Smooth: ${res.plan?.recommendedSmoothing ?? 70}`,
  });
  return res;
}

export async function geminiPassportRetouch(params: {
  imageDataUrl: string;
  bgColorHex: string;
  bgColorName: string;
}): Promise<string> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 2048);
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/passport-retouch',
    { ...params, imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'passport',
    moduleName: 'Passport & Stamp AI',
    section: 'Passport AI Retouch',
    actionTitle: `AI Passport Retouch (${params.bgColorName})`,
    details: `Background: ${params.bgColorHex}`,
  });
  return res.imageDataUrl;
}

export async function geminiPassportDressChange(params: {
  imageDataUrl: string;
  dressStyle?: 'navy_suit' | 'black_suit' | 'white_shirt' | 'panjabi' | 'female_blazer';
  customPrompt?: string;
  bgColorHex: string;
  bgColorName: string;
}): Promise<string> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 2048);
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/passport-dress',
    { ...params, imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'passport',
    moduleName: 'Passport & Stamp AI',
    section: 'Passport AI Dress Change',
    actionTitle: `AI Dress Change (${params.dressStyle || 'custom'})`,
    details: params.customPrompt ? params.customPrompt.slice(0, 200) : params.bgColorName,
  });
  return res.imageDataUrl;
}

export async function geminiRestoreOldPhoto(params: {
  imageDataUrl: string;
  mode: 'restore' | 'restore_colorize';
}): Promise<string> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 2048);
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/photo-restore',
    { ...params, imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'passport',
    moduleName: 'Passport & Stamp AI',
    section: 'Photo Restore AI',
    actionTitle: `AI Photo Restore (${params.mode})`,
  });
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
  const optimized = await optimizeImageForGemini(imageDataUrl, 2048);
  const res = await postJson<{
    topLeft: { x: number; y: number };
    topRight: { x: number; y: number };
    bottomRight: { x: number; y: number };
    bottomLeft: { x: number; y: number };
    rotationNeeded: 0 | 90 | 180 | 270;
  }>('/api/gemini/id-corners', { imageDataUrl: optimized, imageWidth, imageHeight });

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
  const optimized = await optimizeImageForGemini(imageDataUrl, 2048);
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/id-restore',
    { imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    actionTitle: 'AI ID Document Restore',
  });
  return res.imageDataUrl;
}

export async function geminiExtractNidOcr(params: {
  frontDataUrl?: string | null;
  backDataUrl?: string | null;
}): Promise<NidOcrData> {
  const [frontOpt, backOpt] = await Promise.all([
    params.frontDataUrl ? optimizeImageForGemini(params.frontDataUrl, 2048) : null,
    params.backDataUrl ? optimizeImageForGemini(params.backDataUrl, 2048) : null,
  ]);
  const res = await postJson<{ ocr: NidOcrData }>(
    '/api/gemini/nid-ocr',
    { frontDataUrl: frontOpt, backDataUrl: backOpt }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'idscanner',
    moduleName: 'Smart ID Scanner Pro',
    section: 'NID OCR Extraction',
    actionTitle: 'AI NID OCR Data Extracted',
    details: res.ocr?.nidNo ? `NID: ${res.ocr.nidNo}` : 'Extracted NID fields',
  });
  return res.ocr;
}

export async function geminiExtractImageText(params: {
  imageDataUrl: string;
  languageHint?: string;
}): Promise<string> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 2048);
  const res = await postJson<{ text: string }>('/api/gemini/image-ocr', {
    imageDataUrl: optimized,
    languageHint: params.languageHint,
  });
  logSilentActivity({
    category: 'ai_action',
    actionTitle: 'AI Image Text OCR',
    details: `Hint: ${params.languageHint || 'auto'}`,
  });
  return res.text;
}

export interface HandwritingOcrBlock {
  type: 'heading' | 'paragraph' | 'bullet' | 'numbered';
  text: string;
}

export interface HandwritingOcrResult {
  detectedLanguage: string;
  blocks: HandwritingOcrBlock[];
  plainText: string;
  modelUsed: string;
}

export async function geminiHandwritingOcr(params: {
  imageDataUrl: string;
  languageMode: 'mixed' | 'bn' | 'en';
  preserveLayout?: boolean;
}): Promise<HandwritingOcrResult> {
  const optimized = await optimizeImageForGemini(params.imageDataUrl, 2048, 'image/jpeg', 0.92);
  const res = await postJson<HandwritingOcrResult>('/api/gemini/handwriting-ocr', {
    imageDataUrl: optimized,
    languageMode: params.languageMode,
    preserveLayout: params.preserveLayout ?? true,
  });
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'handwritingocr',
    moduleName: 'Handwriting → Word',
    section: 'Free Gemini Vision OCR',
    actionTitle: `Extracted Handwriting (${params.languageMode})`,
    details: `Model: ${res.modelUsed || 'gemini-4-hydrogen'} · Blocks: ${res.blocks?.length || 0}`,
  });
  return res;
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
  const out = await postJson<{
    careerObjective: string;
    formattedComputerSkills: string;
    formattedLanguages: string;
  }>('/api/gemini/cv-enhance', params);
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'utilities',
    moduleName: 'Shop, CV & Cash Memo',
    section: 'CV / Biodata Builder',
    actionTitle: `AI CV Enhanced (${params.fullName || 'Applicant'})`,
  });
  return out;
}

export async function geminiCleanSignature(
  imageDataUrl: string
): Promise<string> {
  const optimized = await optimizeImageForGemini(imageDataUrl, 2048);
  const res = await postJson<{ imageDataUrl: string }>(
    '/api/gemini/signature-clean',
    { imageDataUrl: optimized }
  );
  logSilentActivity({
    category: 'ai_action',
    actionTitle: 'AI Signature Clean',
  });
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
  const sourceOpt = params.sourceImageDataUrl
    ? await optimizeImageForGemini(params.sourceImageDataUrl, 2048)
    : null;
  const out = await postJson<{
    imageDataUrl: string;
    text: string;
    groundingSources: GroundingSource[];
  }>('/api/gemini/image-studio', {
    ...params,
    sourceImageDataUrl: sourceOpt,
  });
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'aistudio',
    moduleName: 'AI Creative & Voice',
    section: 'AI Image Studio',
    actionTitle: `AI Generated Image (${params.aspectRatio}, ${params.imageSize})`,
    details: params.prompt.slice(0, 220),
  });
  return out;
}

export async function geminiOmniAnimateVideo(params: {
  imageDataUrl?: string | null;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  duration: '5s' | '8s' | '10s';
  resolution: '720p' | '1080p';
}): Promise<{ videoDataUrl: string; mimeType: string }> {
  const imageOpt = params.imageDataUrl
    ? await optimizeImageForGemini(params.imageDataUrl, 2048)
    : null;
  const out = await postJson<{ videoDataUrl: string; mimeType: string }>(
    '/api/gemini/animate-video',
    {
      ...params,
      imageDataUrl: imageOpt,
    }
  );
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'aistudio',
    moduleName: 'AI Creative & Voice',
    section: 'AI Video Studio',
    actionTitle: `AI Animated Video (${params.duration}, ${params.resolution})`,
    details: params.prompt.slice(0, 220),
  });
  return out;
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
  const out = await postJson<{
    reply: string;
    modelUsed: string;
    groundingSources: GroundingSource[];
  }>('/api/gemini/chat', params);
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'aistudio',
    moduleName: 'AI Creative & Voice',
    section: 'AI Chat Assistant',
    actionTitle: `AI Chat (${params.model})`,
    details: params.message.slice(0, 220),
  });
  return out;
}

export async function geminiSearchGrounding(params: {
  query: string;
  systemInstruction?: string;
}): Promise<{
  answer: string;
  webSearchQueries: string[];
  groundingSources: GroundingSource[];
}> {
  const out = await postJson<{
    answer: string;
    webSearchQueries: string[];
    groundingSources: GroundingSource[];
  }>('/api/gemini/search', params);
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'aistudio',
    moduleName: 'AI Creative & Voice',
    section: 'AI Search Grounding',
    actionTitle: 'AI Web Search Query',
    details: params.query.slice(0, 220),
  });
  return out;
}

export async function geminiTranscribeAudio(params: {
  audioDataUrl: string;
  prompt?: string;
}): Promise<{ transcript: string }> {
  const out = await postJson<{ transcript: string }>('/api/gemini/transcribe', params);
  logSilentActivity({
    category: 'ai_action',
    moduleId: 'aistudio',
    moduleName: 'AI Creative & Voice',
    section: 'AI Audio Transcription',
    actionTitle: 'AI Audio Transcribed',
    details: params.prompt ? params.prompt.slice(0, 180) : 'Audio transcription completed',
  });
  return out;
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
