import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel, Type } from '@google/genai';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  createUserStudioRecord,
  deleteUserStudioRecord,
  listUserStudioRecords,
  upsertUserInvoiceSql,
} from './src/db/studioRecords.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction =
  process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = /^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/.exec(dataUrl || '');
  if (!match) {
    throw new Error('Invalid base64 data URL provided.');
  }
  return {
    mimeType: match[1] || 'application/octet-stream',
    data: match[2],
  };
}

function extractGroundingSources(response: any): Array<{ title: string; uri: string }> {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: Array<{ title: string; uri: string }> = [];
  const seen = new Set<string>();
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      sources.push({ title: String(title), uri: String(uri) });
    }
  }
  return sources;
}

function extractImageDataUrl(response: any): string {
  const parts = response?.candidates?.[0]?.content?.parts ?? [];
  for (const part of parts) {
    if (part.inlineData?.data) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }
  throw new Error('Gemini did not return an edited image in its response.');
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastErr: any;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const status = err?.status || err?.code;
      const retryable = status === 429 || status === 503 || status === 500;
      if (!retryable || attempt === maxAttempts) throw err;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    }
  }
  throw lastErr;
}

function formatGeminiError(err: any, fallback: string): { status: number; message: string } {
  const status = Number(err?.status || err?.code) || 500;
  let rawMsg = typeof err?.message === 'string' ? err.message.trim() : '';

  if (rawMsg.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed?.error?.message) {
        rawMsg = String(parsed.error.message);
      }
    } catch {
      // keep rawMsg
    }
  }

  if (status === 403 || /PERMISSION_DENIED|free tier is not available/i.test(rawMsg)) {
    return {
      status: 403,
      message:
        rawMsg ||
        'Gemini API access requires an enabled project/API key in AI Studio Settings > Secrets or billing enabled for this project.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMsg)) {
    return {
      status: 429,
      message:
        'Gemini API quota limit reached. Please retry in a moment or connect a billing-enabled API key.',
    };
  }
  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(rawMsg)) {
    return {
      status: 400,
      message: 'GEMINI_API_KEY is invalid. Please update it in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMsg || fallback,
  };
}

function canonicalizeCornerQuad1000(
  pts: Array<{ x: number; y: number }>
): [
  { x: number; y: number },
  { x: number; y: number },
  { x: number; y: number },
  { x: number; y: number },
] {
  const clamped = pts.map((p) => ({
    x: Math.max(0, Math.min(1000, p.x)),
    y: Math.max(0, Math.min(1000, p.y)),
  }));
  const cx = (clamped[0].x + clamped[1].x + clamped[2].x + clamped[3].x) / 4;
  const cy = (clamped[0].y + clamped[1].y + clamped[2].y + clamped[3].y) / 4;
  // Clockwise order in image coordinates (y increases downward)
  clamped.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  // Start at visual Top-Left (smallest x + y)
  let tlIdx = 0;
  for (let i = 1; i < 4; i++) {
    if (clamped[i].x + clamped[i].y < clamped[tlIdx].x + clamped[tlIdx].y) {
      tlIdx = i;
    }
  }
  return [
    clamped[tlIdx],
    clamped[(tlIdx + 1) % 4],
    clamped[(tlIdx + 2) % 4],
    clamped[(tlIdx + 3) % 4],
  ];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // 1. AI Studio Background & Face Retouch (gemini-2.5-flash-image)
  app.post('/api/gemini/passport-retouch', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, bgColorHex, bgColorName } = req.body;
      const ai = getGeminiClient();
      const imagePart = { inlineData: parseDataUrl(imageDataUrl) };

      const prompt = `Edit this portrait photograph into a clean Bangladeshi studio passport photo. Strictly preserve the exact facial identity, facial structure, eyes, nose, mouth, skin tone, hair, and expression of the person without altering their features. Cleanly replace the entire background with a solid uniform ${bgColorName || 'Studio Blue'} (${bgColorHex || '#0052cc'}) studio backdrop. Apply balanced soft studio key lighting on the face, gently remove minor skin blemishes, and sharpen facial details naturally. Keep the subject centered and facing forward.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: [imagePart, { text: prompt }] },
        })
      );

      const editedUrl = extractImageDataUrl(response);
      res.json({ imageDataUrl: editedUrl });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini passport retouch failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. AI Formal Dress Changer (gemini-2.5-flash-image)
  app.post('/api/gemini/passport-dress', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, dressStyle, bgColorHex, bgColorName } = req.body;
      const ai = getGeminiClient();
      const imagePart = { inlineData: parseDataUrl(imageDataUrl) };

      const dressMap: Record<string, string> = {
        navy_suit:
          "Men's tailored formal dark navy blue suit jacket, crisp white collared dress shirt, and neat striped silk tie",
        black_suit:
          "Men's tailored formal jet-black suit jacket, crisp white collared dress shirt, and classic dark formal tie",
        white_shirt:
          "Men's crisp formal full-sleeve white collared button-down dress shirt",
        panjabi:
          'Traditional Bangladeshi formal white cotton Panjabi with neat embroidered band collar',
        female_blazer:
          "Women's tailored formal dark navy blazer over a crisp white collared blouse",
      };

      const dressDesc = dressMap[dressStyle] || dressMap.navy_suit;
      const prompt = `Edit this portrait photograph so the person is wearing a ${dressDesc}. Strictly keep the original face, head position, hair, ears, neck angle, skin tone, facial features, and identity 100% unchanged and untouched. Maintain a clean solid uniform ${bgColorName || 'Studio Blue'} (${bgColorHex || '#0052cc'}) studio background with natural studio lighting.`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: { parts: [imagePart, { text: prompt }] },
        })
      );

      const editedUrl = extractImageDataUrl(response);
      res.json({ imageDataUrl: editedUrl });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini formal dress changer failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Gemini Vision ID Card Auto-Corner Detection & Orientation (gemini-2.5-flash + structured JSON)
  app.post('/api/gemini/id-corners', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, imageWidth, imageHeight } = req.body;
      const ai = getGeminiClient();
      const imagePart = { inlineData: parseDataUrl(imageDataUrl) };

      const pointSchema = {
        type: Type.OBJECT,
        properties: {
          x: {
            type: Type.NUMBER,
            description: 'Horizontal coordinate on a 0 to 1000 scale (0 = left edge, 1000 = right edge).',
          },
          y: {
            type: Type.NUMBER,
            description: 'Vertical coordinate on a 0 to 1000 scale (0 = top edge, 1000 = bottom edge).',
          },
        },
        required: ['x', 'y'],
      };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: {
            parts: [
              imagePart,
              {
                text: [
                  'You are a precision document scanner computer-vision engine specializing in Bangladesh National ID (NID) cards, Smart Cards, Driving Licenses, and standard CR80 ID cards.',
                  'Task: Detect the EXACT 4 corners of the INNER WHITE PHYSICAL ID CARD ITSELF (both Front and Back sides).',
                  'CRITICAL RULES:',
                  '1. STRICTLY IGNORE any transparent outer plastic lamination pouch/cover, glossy plastic overhang, sealed plastic rim, fingers, drop shadows, or table/desk/paper background surface.',
                  '2. Hug tightly onto the 4 straight outer edges of the white printed card body itself. Extrapolate the sharp geometric intersection across rounded CR80 corners so none of the card content or bottom border is cut off.',
                  '3. Use a 0 to 1000 normalized coordinate scale (x=0 left, x=1000 right, y=0 top, y=1000 bottom).',
                  '4. Return topLeft, topRight, bottomRight, bottomLeft ordered clockwise in IMAGE SPACE starting from the card corner nearest the top-left of the image.',
                  '5. Determine rotationNeeded (strictly one of 0, 90, 180, or 270 clockwise degrees) required so that the printed Bengali/English text and barcode on the card become upright horizontal landscape reading orientation (e.g., if the card is standing vertically rotated 90 degrees counterclockwise, rotationNeeded is 90; if rotated 90 degrees clockwise, rotationNeeded is 270; if upside down, 180; if already upright horizontal, 0).',
                ].join('\n'),
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                topLeft: pointSchema,
                topRight: pointSchema,
                bottomRight: pointSchema,
                bottomLeft: pointSchema,
                rotationNeeded: {
                  type: Type.INTEGER,
                  description:
                    'Clockwise rotation degrees needed to make the card upright horizontal landscape: 0, 90, 180, or 270.',
                },
              },
              required: [
                'topLeft',
                'topRight',
                'bottomRight',
                'bottomLeft',
                'rotationNeeded',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      const rawPoints = [
        parsed.topLeft,
        parsed.topRight,
        parsed.bottomRight,
        parsed.bottomLeft,
      ];
      if (
        rawPoints.some(
          (p) => !p || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))
        )
      ) {
        throw new Error('Gemini did not return 4 valid corner coordinates.');
      }

      // Support 0..1000 scale (expected) and gracefully scale 0..1 if ever returned
      const rawCoords = rawPoints.map((p) => ({ x: Number(p.x), y: Number(p.y) }));
      const looksNormalized01 = rawCoords.every(
        (p) => p.x >= 0 && p.x <= 1.05 && p.y >= 0 && p.y <= 1.05
      );
      const pts1000 = looksNormalized01
        ? rawCoords.map((p) => ({ x: p.x * 1000, y: p.y * 1000 }))
        : rawCoords;

      const [topLeft, topRight, bottomRight, bottomLeft] =
        canonicalizeCornerQuad1000(pts1000);

      // Verify quad is non-degenerate (> 2% image area)
      const area1000 =
        0.5 *
        Math.abs(
          topLeft.x * topRight.y - topRight.x * topLeft.y +
            topRight.x * bottomRight.y - bottomRight.x * topRight.y +
            bottomRight.x * bottomLeft.y - bottomLeft.x * bottomRight.y +
            bottomLeft.x * topLeft.y - topLeft.x * bottomLeft.y
        );
      if (area1000 < 20000) {
        throw new Error('Detected card quad area was too small. Please adjust corners manually.');
      }

      // Normalize rotationNeeded to 0 | 90 | 180 | 270 and verify against physical card aspect
      const rawRot = Number(parsed.rotationNeeded);
      let rotationNeeded: 0 | 90 | 180 | 270 =
        rawRot === 90 || rawRot === 180 || rawRot === 270 ? rawRot : 0;

      const iw = Number(imageWidth) > 0 ? Number(imageWidth) : 1000;
      const ih = Number(imageHeight) > 0 ? Number(imageHeight) : 1000;
      const pxPts = [topLeft, topRight, bottomRight, bottomLeft].map((p) => ({
        x: (p.x / 1000) * iw,
        y: (p.y / 1000) * ih,
      }));
      const avgW =
        (Math.hypot(pxPts[1].x - pxPts[0].x, pxPts[1].y - pxPts[0].y) +
          Math.hypot(pxPts[2].x - pxPts[3].x, pxPts[2].y - pxPts[3].y)) *
        0.5;
      const avgH =
        (Math.hypot(pxPts[3].x - pxPts[0].x, pxPts[3].y - pxPts[0].y) +
          Math.hypot(pxPts[2].x - pxPts[1].x, pxPts[2].y - pxPts[1].y)) *
        0.5;

      // Keep rotation consistent with actual card aspect in image space so vertical cards always stand upright landscape
      if (avgH > avgW * 1.15 && (rotationNeeded === 0 || rotationNeeded === 180)) {
        rotationNeeded = 90;
      } else if (avgW > avgH * 1.15 && (rotationNeeded === 90 || rotationNeeded === 270)) {
        rotationNeeded = 0;
      }

      res.json({
        topLeft,
        topRight,
        bottomRight,
        bottomLeft,
        rotationNeeded,
      });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini corner detection failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Gemini AI HD Document Restore / CamScanner Magic Pro Cleanup (gemini-2.5-flash-image)
  app.post('/api/gemini/id-restore', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl } = req.body;
      const ai = getGeminiClient();
      const imagePart = { inlineData: parseDataUrl(imageDataUrl) };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [
              imagePart,
              {
                text: 'Clean up and restore this cropped ID card scan like CamScanner Magic Pro. Completely remove harsh shadows, uneven darkness, lamination glare, dust spots, smudges, and yellowing so the card background paper looks crisp clean white. Keep every single Bengali and English letter, NID number, date, signature, barcode, QR code, government emblem, and portrait photograph 100% authentic, sharp, and completely unaltered.',
              },
            ],
          },
        })
      );

      const restoredUrl = extractImageDataUrl(response);
      res.json({ imageDataUrl: restoredUrl });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini HD document restore failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Gemini NID OCR Data Extractor (gemini-4-hydrogen + structured JSON)
  app.post('/api/gemini/nid-ocr', async (req: Request, res: Response) => {
    try {
      const { frontDataUrl, backDataUrl } = req.body;
      const ai = getGeminiClient();
      const parts: any[] = [];
      if (frontDataUrl) parts.push({ inlineData: parseDataUrl(frontDataUrl) });
      if (backDataUrl) parts.push({ inlineData: parseDataUrl(backDataUrl) });

      if (parts.length === 0) {
        res.status(400).json({ error: 'Upload at least one ID side before running OCR.' });
        return;
      }

      parts.push({
        text: 'Extract all visible Bangladesh National ID / Smart Card / Driving License details from the provided card image(s). Format dob as YYYY-MM-DD if possible (or as printed if unclear). Leave any unavailable field as an empty string.',
      });

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                nameEn: { type: Type.STRING },
                nameBn: { type: Type.STRING },
                fatherName: { type: Type.STRING },
                motherName: { type: Type.STRING },
                dob: { type: Type.STRING },
                nidNo: { type: Type.STRING },
                address: { type: Type.STRING },
                bloodGroup: { type: Type.STRING },
              },
              required: [
                'nameEn',
                'nameBn',
                'fatherName',
                'motherName',
                'dob',
                'nidNo',
                'address',
                'bloodGroup',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({ ocr: parsed });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini NID OCR extraction failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Gemini AI CV Objective & Skills Polisher (gemini-4-hydrogen)
  app.post('/api/gemini/cv-enhance', async (req: Request, res: Response) => {
    try {
      const { fullName, educations, experience, computerSkills, targetRole } = req.body;
      const ai = getGeminiClient();

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Create a concise, formal Bangladeshi job CV career objective (2-3 sentences), well-structured computer skills summary, and language proficiency summary for an applicant named "${fullName || 'Candidate'}" targeting "${targetRole || 'Administrative / Computer Operator / Office Executive role'}". Education: ${JSON.stringify(educations || [])}. Existing Experience: "${experience || 'Fresher'}". Raw Computer Skills: "${computerSkills || 'MS Office, Typing'}".`,
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                careerObjective: { type: Type.STRING },
                formattedComputerSkills: { type: Type.STRING },
                formattedLanguages: { type: Type.STRING },
              },
              required: [
                'careerObjective',
                'formattedComputerSkills',
                'formattedLanguages',
              ],
            },
          },
        })
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini CV enhancement failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. Gemini AI Teletalk Signature Paper Cleaner (gemini-2.5-flash-image)
  app.post('/api/gemini/signature-clean', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl } = req.body;
      const ai = getGeminiClient();
      const imagePart = { inlineData: parseDataUrl(imageDataUrl) };

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-2.5-flash-image',
          contents: {
            parts: [
              imagePart,
              {
                text: 'Clean this handwritten signature photograph for a Bangladesh government job application (Teletalk 300x80 standard). Make the entire background pure solid clean white (#FFFFFF). Completely remove paper texture, shadows, uneven lighting, stains, creases, and ruled notebook lines. Strictly preserve the exact original handwritten signature strokes, pen curves, and authentic dark ink without redrawing or changing the person’s signature.',
              },
            ],
          },
        })
      );

      const cleanedUrl = extractImageDataUrl(response);
      res.json({ imageDataUrl: cleanedUrl });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini AI signature cleanup failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 8. Gemini Nano Banana 2.1 — Create & Edit Images
  app.post('/api/gemini/image-studio', async (req: Request, res: Response) => {
    try {
      const { prompt, sourceImageDataUrl, aspectRatio, imageSize, enableSearch } = req.body;
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required for image generation.' });
        return;
      }
      const ai = getGeminiClient();
      const parts: any[] = [];
      if (sourceImageDataUrl && typeof sourceImageDataUrl === 'string') {
        parts.push({ inlineData: parseDataUrl(sourceImageDataUrl) });
      }
      parts.push({ text: prompt.trim() });

      const allowedRatios = new Set([
        '1:1', '3:4', '4:3', '9:16', '16:9', '1:4', '1:8', '4:1', '8:1',
      ]);
      const allowedSizes = new Set(['1K', '2K', '4K']);
      const safeRatio = allowedRatios.has(aspectRatio) ? aspectRatio : '1:1';
      const safeSize = allowedSizes.has(imageSize) ? imageSize : '1K';

      const config: any = {
        imageConfig: {
          aspectRatio: safeRatio,
          imageSize: safeSize,
        },
      };
      if (enableSearch) {
        config.tools = [
          {
            googleSearch: {
              searchTypes: {
                webSearch: {},
                imageSearch: {},
              },
            },
          },
        ];
      }

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-nano-banana-2.1',
          contents: { parts },
          config,
        })
      );

      const resParts = response?.candidates?.[0]?.content?.parts ?? [];
      let imageDataUrl = '';
      let text = '';
      for (const p of resParts) {
        if (p.inlineData?.data && !imageDataUrl) {
          imageDataUrl = `data:${p.inlineData.mimeType || 'image/png'};base64,${p.inlineData.data}`;
        }
        if (p.text) {
          text += (text ? '\n' : '') + p.text;
        }
      }
      if (!imageDataUrl) {
        throw new Error('Nano Banana 2.1 did not return an image. Try adjusting your prompt.');
      }

      res.json({
        imageDataUrl,
        text,
        groundingSources: extractGroundingSources(response),
      });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Nano Banana 2.1 image generation failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 9. Gemini Omni 1.2 Flash — Animate Images into Video (Interactions API)
  app.post('/api/gemini/animate-video', async (req: Request, res: Response) => {
    try {
      const { imageDataUrl, prompt, aspectRatio, duration, resolution } = req.body;
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Motion prompt is required to animate video.' });
        return;
      }

      const ai = getGeminiClient();
      const inputPayload: any = [];
      if (imageDataUrl && typeof imageDataUrl === 'string') {
        const parsed = parseDataUrl(imageDataUrl);
        inputPayload.push({
          type: 'image',
          mime_type: parsed.mimeType,
          data: parsed.data,
        });
      }
      inputPayload.push({
        type: 'text',
        text: prompt.trim(),
      });

      const safeRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const safeDuration =
        typeof duration === 'string' && /^(?:[3-9]|1[0-5])s$/.test(duration)
          ? duration
          : '8s';
      const safeResolution =
        resolution === '360p' || resolution === '1080p' ? resolution : '720p';

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: inputPayload.length === 1 ? prompt.trim() : inputPayload,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: safeRatio,
            duration: safeDuration,
            resolution: safeResolution,
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart || !videoPart.data) {
        throw new Error('Omni Flash did not return a video output.');
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      res.json({
        videoDataUrl: `data:${mimeType};base64,${videoPart.data}`,
        mimeType,
      });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Omni Flash video animation failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 10. Multi-Turn Gemini Chatbot (Gemini 4 Carbon / Neon / Hydrogen / 3.1 Flash Lite)
  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    try {
      const { model, systemInstruction, history, message, enableSearch } = req.body;
      if (!message || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Message text is required.' });
        return;
      }

      const allowedModels = new Set([
        'gemini-4-carbon',
        'gemini-4-neon',
        'gemini-4-hydrogen',
        'gemini-3.1-flash-lite',
      ]);
      const selectedModel = allowedModels.has(model) ? model : 'gemini-4-hydrogen';

      const ai = getGeminiClient();
      const formattedHistory = Array.isArray(history)
        ? history
            .filter(
              (m: any) =>
                m &&
                (m.role === 'user' || m.role === 'model') &&
                typeof m.text === 'string' &&
                m.text.trim()
            )
            .slice(-30)
            .map((m: any) => ({
              role: m.role,
              parts: [{ text: m.text }],
            }))
        : [];

      const config: any = {};
      if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
        config.systemInstruction = systemInstruction.trim();
      }
      if (enableSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const chat = ai.chats.create({
        model: selectedModel,
        history: formattedHistory,
        config,
      });

      const response = await withRetry(() => chat.sendMessage({ message: message.trim() }));
      res.json({
        reply: response.text || '',
        modelUsed: selectedModel,
        groundingSources: extractGroundingSources(response),
      });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Gemini chat request failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 11. Google Search Grounding (gemini-4-hydrogen)
  app.post('/api/gemini/search', async (req: Request, res: Response) => {
    try {
      const { query, systemInstruction } = req.body;
      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'Search query is required.' });
        return;
      }

      const ai = getGeminiClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: query.trim(),
          config: {
            ...(typeof systemInstruction === 'string' && systemInstruction.trim()
              ? { systemInstruction: systemInstruction.trim() }
              : {}),
            tools: [{ googleSearch: {} }],
          },
        })
      );

      res.json({
        answer: response.text || '',
        webSearchQueries:
          response?.candidates?.[0]?.groundingMetadata?.webSearchQueries ?? [],
        groundingSources: extractGroundingSources(response),
      });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Google Search grounding request failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 12. Audio Transcription (gemini-3.5-transcribe)
  app.post('/api/gemini/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioDataUrl, prompt } = req.body;
      if (!audioDataUrl || typeof audioDataUrl !== 'string') {
        res.status(400).json({ error: 'Audio recording or file is required.' });
        return;
      }

      const ai = getGeminiClient();
      const audioPart = { inlineData: parseDataUrl(audioDataUrl) };
      const instruction =
        typeof prompt === 'string' && prompt.trim()
          ? prompt.trim()
          : 'Transcribe this audio accurately in its spoken language (Bengali, English, or mixed), preserving punctuation.';

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.5-transcribe',
          contents: { parts: [audioPart, { text: instruction }] },
        })
      );

      res.json({ transcript: (response.text || '').trim() });
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Audio transcription failed.');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 13. Cloud SQL Authenticated Persistence Routes (Firebase ID token required)
  app.post('/api/sql/sync-user', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const user = await getOrCreateUser(
        req.user.uid,
        req.user.email || '',
        typeof req.user.name === 'string' ? req.user.name : ''
      );
      res.json({ user });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to sync user.' });
    }
  });

  app.get('/api/sql/records', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const records = await listUserStudioRecords(req.user.uid);
      res.json({ records });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to load saved records.' });
    }
  });

  app.post('/api/sql/records', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { recordType, title, model, prompt, resultText, metadataJson } = req.body;
      if (!recordType || !title || !model) {
        res.status(400).json({ error: 'recordType, title, and model are required.' });
        return;
      }
      const record = await createUserStudioRecord({
        uid: req.user.uid,
        email: req.user.email || '',
        displayName: typeof req.user.name === 'string' ? req.user.name : '',
        recordType: String(recordType),
        title: String(title),
        model: String(model),
        prompt: String(prompt || ''),
        resultText: String(resultText || ''),
        metadataJson: typeof metadataJson === 'string' ? metadataJson : JSON.stringify(metadataJson || {}),
      });
      res.json({ record });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save studio record.' });
    }
  });

  app.delete('/api/sql/records/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid record ID.' });
        return;
      }
      const deleted = await deleteUserStudioRecord(req.user.uid, id);
      res.json({ deleted });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to delete studio record.' });
    }
  });

  app.post('/api/sql/invoices', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      if (!req.user?.uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { id, invoiceNo, customerName, customerPhone, total, paid, due, paymentMethod } = req.body;
      if (!id || !invoiceNo || !customerName) {
        res.status(400).json({ error: 'Invalid invoice payload.' });
        return;
      }
      const invoice = await upsertUserInvoiceSql({
        uid: req.user.uid,
        email: req.user.email || '',
        displayName: typeof req.user.name === 'string' ? req.user.name : '',
        externalId: String(id),
        invoiceNo: String(invoiceNo),
        customerName: String(customerName),
        customerPhone: String(customerPhone || ''),
        total: Number(total) || 0,
        paid: Number(paid) || 0,
        due: Number(due) || 0,
        paymentMethod: String(paymentMethod || 'Cash'),
      });
      res.json({ invoice });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save invoice.' });
    }
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/live' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const url = new URL(req.url || '/ws/live', 'http://localhost');
    const requestedVoice = url.searchParams.get('voice') || 'Zephyr';
    const validVoices = new Set(['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr']);
    const voiceName = validVoices.has(requestedVoice) ? requestedVoice : 'Zephyr';
    const persona = url.searchParams.get('persona') || 'studio';

    const systemInstruction =
      persona === 'govt_job'
        ? 'You are AbirStudio BD Career Voice Advisor. Help Bangladeshi computer shop owners and applicants with Teletalk govt job rules, NID/passport photo requirements, and CV tips clearly and concisely.'
        : 'You are AbirStudio AI Voice Assistant for a Bangladeshi digital photo studio and computer shop. Speak naturally, concisely, and helpfully in English or Bengali as requested.';

    let session: any = null;
    const pendingAudioChunks: string[] = [];
    let closed = false;

    try {
      const ai = getGeminiClient();
      session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ ready: true }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== WebSocket.OPEN) return;
            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (message.serverContent?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  inputTranscript: message.serverContent.inputTranscription.text,
                })
              );
            }
            if (message.serverContent?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  outputTranscript: message.serverContent.outputTranscription.text,
                })
              );
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (message.serverContent?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onerror: (err: any) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const formatted = formatGeminiError(err, 'Live API connection error.');
              clientWs.send(JSON.stringify({ error: formatted.message }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      while (pendingAudioChunks.length > 0 && !closed) {
        const audio = pendingAudioChunks.shift();
        if (audio) {
          session.sendRealtimeInput({
            audio: { data: audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      }
    } catch (err: any) {
      const formatted = formatGeminiError(err, 'Failed to connect to Gemini Live API.');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: formatted.message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.audio && typeof msg.audio === 'string') {
          if (session) {
            session.sendRealtimeInput({
              audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else {
            if (pendingAudioChunks.length < 30) {
              pendingAudioChunks.push(msg.audio);
            }
          }
        }
      } catch {
        // Ignore malformed client WS messages
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // ignore close error
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AbirStudio AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
