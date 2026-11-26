import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Bot,
  Download,
  ExternalLink,
  Film,
  Globe,
  ImagePlus,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Save,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Video,
  Wand2,
} from 'lucide-react';
import {
  AiCreationRecord,
  AiStudioTabId,
  ChatTurnMessage,
  CloudUserInfo,
  GroundingSource,
} from '../../types/studio';
import { DEMO_PASSPORT_PORTRAIT_URL } from '../../utils/demoGenerators';
import {
  deleteAiCreationFromCloud,
  fetchAiCreationsFromCloud,
  saveAiCreationToCloud,
} from '../../utils/firebaseClient';
import {
  geminiMultiTurnChat,
  geminiNanoBananaImage,
  geminiOmniAnimateVideo,
  geminiSearchGrounding,
  geminiTranscribeAudio,
  saveSqlStudioRecord,
} from '../../utils/geminiApiClient';

interface AiCreativeStudioModuleProps {
  cloudUser: CloudUserInfo | null;
  onUseImageInCv: (dataUrl: string) => void;
}

const IMAGE_ASPECT_RATIOS = [
  '1:1',
  '3:4',
  '4:3',
  '9:16',
  '16:9',
  '1:4',
  '1:8',
  '4:1',
  '8:1',
] as const;

const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

const CHAT_MODELS = [
  {
    id: 'gemini-4-hydrogen' as const,
    label: 'Gemini 4 Hydrogen',
    hint: 'Fast, balanced & Web Search',
  },
  {
    id: 'gemini-4-carbon' as const,
    label: 'Gemini 4 Carbon',
    hint: 'Deep reasoning & complex tasks',
  },
  {
    id: 'gemini-4-neon' as const,
    label: 'Gemini 4 Neon',
    hint: 'High-precision multi-step tasks',
  },
  {
    id: 'gemini-3.1-flash-lite' as const,
    label: 'Gemini 3.1 Flash Lite',
    hint: 'Ultra-fast everyday responses',
  },
];

const CHAT_PERSONAS = [
  {
    id: 'studio',
    label: 'Digital Studio Assistant',
    instruction:
      'You are AbirStudio AI Assistant for a Bangladeshi photo studio and computer shop. Help clearly with passport/visa photo sizing, CV writing, Teletalk govt job applications, and customer communication.',
  },
  {
    id: 'govt_job',
    label: 'BD Govt Job Advisor',
    instruction:
      'You are a Bangladesh Government Job & Teletalk Application Specialist. Provide accurate guidance on Teletalk photo/signature dimensions (300x300, 300x80), age calculation cutoffs, BCS/Primary/Bank application procedures, and official circular checks.',
  },
  {
    id: 'writer',
    label: 'Bilingual Bangla/English Writer',
    instruction:
      'You are a professional bilingual writer in Bengali and English for official letters, applications, CVs, affidavits, and commercial shop flyers in Bangladesh.',
  },
];

const LIVE_VOICES = ['Zephyr', 'Kore', 'Puck', 'Charon', 'Fenrir'] as const;

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const AiCreativeStudioModule: React.FC<AiCreativeStudioModuleProps> = ({
  cloudUser,
  onUseImageInCv,
}) => {
  const [activeTab, setActiveTab] = useState<AiStudioTabId>('image');
  const [savedCreations, setSavedCreations] = useState<AiCreationRecord[]>([]);
  const [savingToast, setSavingToast] = useState<string | null>(null);

  // --- Tab 1: Nano Banana 2.1 Image Studio ---
  const [imgPrompt, setImgPrompt] = useState(
    'A warm, modern Bangladeshi digital photography studio desk with softbox lighting, DSLR camera, and crisp framed portrait prints, editorial photography'
  );
  const [sourceImgUrl, setSourceImgUrl] = useState<string | null>(null);
  const [imgAspectRatio, setImgAspectRatio] =
    useState<(typeof IMAGE_ASPECT_RATIOS)[number]>('16:9');
  const [imgSize, setImgSize] = useState<(typeof IMAGE_SIZES)[number]>('1K');
  const [imgSearchGrounding, setImgSearchGrounding] = useState(false);
  const [generatedImgUrl, setGeneratedImgUrl] = useState<string | null>(null);
  const [generatedImgNote, setGeneratedImgNote] = useState<string>('');
  const [generatedImgSources, setGeneratedImgSources] = useState<GroundingSource[]>([]);
  const [imgLoading, setImgLoading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const imgFileRef = useRef<HTMLInputElement | null>(null);

  // --- Tab 2: Omni 1.2 Flash Image-to-Video ---
  const [vidSourceImg, setVidSourceImg] = useState<string | null>(null);
  const [vidPrompt, setVidPrompt] = useState(
    'Subtle cinematic studio camera push-in with gentle warm rim light shimmering across the subject'
  );
  const [vidAspectRatio, setVidAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [vidDuration, setVidDuration] = useState<'5s' | '8s' | '10s'>('8s');
  const [vidResolution, setVidResolution] = useState<'720p' | '1080p'>('720p');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [vidLoading, setVidLoading] = useState(false);
  const [vidError, setVidError] = useState<string | null>(null);
  const vidFileRef = useRef<HTMLInputElement | null>(null);

  // --- Tab 3: Multi-Turn Gemini Chatbot & Search Grounding ---
  const [chatModel, setChatModel] =
    useState<(typeof CHAT_MODELS)[number]['id']>('gemini-4-hydrogen');
  const [chatPersonaId, setChatPersonaId] = useState('studio');
  const [customSystemPrompt, setCustomSystemPrompt] = useState(CHAT_PERSONAS[0].instruction);
  const [chatEnableSearch, setChatEnableSearch] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatTurnMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // --- Tab 4A: Real-Time Voice Live (gemini-3.8-live) ---
  const [liveVoice, setLiveVoice] = useState<(typeof LIVE_VOICES)[number]>('Zephyr');
  const [livePersona, setLivePersona] = useState<'studio' | 'govt_job'>('studio');
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveConnecting, setLiveConnecting] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ id: string; speaker: 'You' | 'AbirStudio Voice'; text: string }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());

  // --- Tab 4B: Audio Transcription (gemini-3.5-transcribe) ---
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string>('');
  const [audioPromptHint, setAudioPromptHint] = useState('');
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [transcriptResult, setTranscriptResult] = useState('');
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync saved AI creations from Firestore when signed in
  useEffect(() => {
    if (!cloudUser?.uid) return;
    let active = true;
    fetchAiCreationsFromCloud(cloudUser.uid)
      .then((rows) => {
        if (active) setSavedCreations(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cloudUser?.uid]);

  useEffect(() => {
    chatScrollRef.current?.scrollTo({
      top: chatScrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [chatMessages, chatLoading]);

  // Clean up Live WebSocket & audio nodes on unmount
  useEffect(() => {
    return () => {
      stopLiveVoice();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const persistCreation = async (
    kind: AiCreationRecord['kind'],
    model: string,
    title: string,
    prompt: string,
    summary: string
  ) => {
    const rec: AiCreationRecord = {
      id: `ai_${Date.now()}`,
      kind,
      model,
      title: title.slice(0, 160),
      prompt: prompt.slice(0, 4000),
      summary: summary.slice(0, 12000),
      createdAt: new Date().toISOString(),
    };
    setSavedCreations((prev) => [rec, ...prev.slice(0, 29)]);
    if (cloudUser?.uid) {
      await Promise.allSettled([
        saveAiCreationToCloud(cloudUser.uid, rec),
        saveSqlStudioRecord({
          recordType: kind,
          title: rec.title,
          model: rec.model,
          prompt: rec.prompt,
          resultText: rec.summary,
        }),
      ]);
    }
    setSavingToast('Saved to Studio History');
    setTimeout(() => setSavingToast(null), 2200);
  };

  const handleDeleteCreation = async (id: string) => {
    setSavedCreations((prev) => prev.filter((r) => r.id !== id));
    if (cloudUser?.uid) {
      await deleteAiCreationFromCloud(cloudUser.uid, id).catch(() => {});
    }
  };

  const handleReadFileAsDataUrl = (
    file: File | undefined,
    cb: (url: string, name: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        cb(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  // --- Image Studio Handlers ---
  const handleGenerateImage = async () => {
    if (!imgPrompt.trim()) return;
    setImgLoading(true);
    setImgError(null);
    try {
      const res = await geminiNanoBananaImage({
        prompt: imgPrompt.trim(),
        sourceImageDataUrl: sourceImgUrl,
        aspectRatio: imgAspectRatio,
        imageSize: imgSize,
        enableSearch: imgSearchGrounding,
      });
      setGeneratedImgUrl(res.imageDataUrl);
      setGeneratedImgNote(res.text || '');
      setGeneratedImgSources(res.groundingSources || []);
    } catch (err: any) {
      setImgError(err?.message || 'Image generation failed.');
    } finally {
      setImgLoading(false);
    }
  };

  // --- Video Animator Handlers ---
  const handleAnimateVideo = async () => {
    if (!vidPrompt.trim()) return;
    setVidLoading(true);
    setVidError(null);
    try {
      const res = await geminiOmniAnimateVideo({
        imageDataUrl: vidSourceImg,
        prompt: vidPrompt.trim(),
        aspectRatio: vidAspectRatio,
        duration: vidDuration,
        resolution: vidResolution,
      });
      setGeneratedVideoUrl(res.videoDataUrl);
    } catch (err: any) {
      setVidError(err?.message || 'Video generation failed.');
    } finally {
      setVidLoading(false);
    }
  };

  // --- Multi-Turn Chat & Search Grounding Handlers ---
  const handleSendChat = async (mode: 'chat' | 'search' = 'chat') => {
    const trimmed = chatInput.trim();
    if (!trimmed || chatLoading) return;

    const userTurn: ChatTurnMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userTurn];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      if (mode === 'search') {
        const res = await geminiSearchGrounding({
          query: trimmed,
          systemInstruction: customSystemPrompt,
        });
        setChatMessages((prev) => [
          ...prev,
          {
            id: `m_${Date.now()}`,
            role: 'model',
            text: res.answer,
            modelUsed: 'gemini-4-hydrogen (Search)',
            sources: res.groundingSources,
            createdAt: new Date().toISOString(),
          },
        ]);
      } else {
        const res = await geminiMultiTurnChat({
          model: chatModel,
          systemInstruction: customSystemPrompt,
          history: chatMessages.map((m) => ({ role: m.role, text: m.text })),
          message: trimmed,
          enableSearch: chatEnableSearch,
        });
        setChatMessages((prev) => [
          ...prev,
          {
            id: `m_${Date.now()}`,
            role: 'model',
            text: res.reply,
            modelUsed: res.modelUsed,
            sources: res.groundingSources,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } catch (err: any) {
      setChatError(err?.message || 'Chat request failed.');
    } finally {
      setChatLoading(false);
    }
  };

  // --- Live Voice Conversation Handlers ---
  const clearPlaybackQueue = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextPlayTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
  };

  const schedulePcmChunk = (base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const float32 = base64PcmToFloat32(base64Audio);
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(src);
    src.onended = () => {
      activeSourcesRef.current.delete(src);
    };
    src.start(startAt);
  };

  const stopLiveVoice = () => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    clearPlaybackQueue();
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    setLiveConnected(false);
    setLiveConnecting(false);
  };

  const startLiveVoice = async () => {
    if (liveConnected || liveConnecting) return;
    setLiveError(null);
    setLiveConnecting(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/ws/live?voice=${encodeURIComponent(liveVoice)}&persona=${encodeURIComponent(livePersona)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        setLiveConnecting(false);
        setLiveConnected(true);

        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const base64 = pcmFloat32ToBase64(e.inputBuffer.getChannelData(0));
          ws.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.audio) {
            schedulePcmChunk(msg.audio);
          }
          if (msg.interrupted) {
            clearPlaybackQueue();
          }
          if (msg.inputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-24),
              { id: `in_${Date.now()}_${Math.random()}`, speaker: 'You', text: msg.inputTranscript },
            ]);
          }
          if (msg.outputTranscript) {
            setLiveTranscripts((prev) => [
              ...prev.slice(-24),
              {
                id: `out_${Date.now()}_${Math.random()}`,
                speaker: 'AbirStudio Voice',
                text: msg.outputTranscript,
              },
            ]);
          }
          if (msg.error) {
            setLiveError(msg.error);
            stopLiveVoice();
          }
        } catch {
          // ignore
        }
      };

      ws.onerror = () => {
        setLiveError('Live WebSocket connection failed.');
        stopLiveVoice();
      };

      ws.onclose = () => {
        stopLiveVoice();
      };
    } catch (err: any) {
      setLiveError(err?.message || 'Microphone access or Live session failed.');
      stopLiveVoice();
    }
  };

  // --- Audio Transcription Handlers ---
  const handleToggleMicRecord = async () => {
    if (recordingAudio && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingAudio(false);
      return;
    }

    setTranscribeError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            setAudioDataUrl(reader.result);
            setAudioFileName(`mic_recording_${new Date().toLocaleTimeString()}.webm`);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
    } catch (err: any) {
      setTranscribeError(err?.message || 'Could not access microphone for recording.');
    }
  };

  const handleTranscribe = async () => {
    if (!audioDataUrl) return;
    setTranscribing(true);
    setTranscribeError(null);
    try {
      const res = await geminiTranscribeAudio({
        audioDataUrl,
        prompt: audioPromptHint.trim() || undefined,
      });
      setTranscriptResult(res.transcript);
    } catch (err: any) {
      setTranscribeError(err?.message || 'Audio transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            AI Creative &amp; Voice Studio
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nano Banana 2.1 Image Studio · Omni Flash Video · Gemini 4 Search &amp; Chat · Live Voice &amp; Audio Transcribe
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'image', label: 'Image Create & Edit', icon: Sparkles },
              { id: 'video', label: 'Animate to Video', icon: Film },
              { id: 'chat', label: 'Gemini 4 Chat & Search', icon: Bot },
              { id: 'voice', label: 'Live Voice & Transcribe', icon: AudioLines },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F4C81] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#F4B400]' : ''}`} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {savingToast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300">
          {savingToast}
        </div>
      )}

      {/* TAB 1: CREATE & EDIT IMAGES (gemini-nano-banana-2.1) */}
      {activeTab === 'image' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Nano Banana 2.1 · Image Studio
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={imgFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleReadFileAsDataUrl(e.target.files?.[0], (url) => setSourceImgUrl(url))
                  }
                />
                <button
                  type="button"
                  onClick={() => imgFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Edit Photo
                </button>
                <button
                  type="button"
                  onClick={() => setSourceImgUrl(DEMO_PASSPORT_PORTRAIT_URL)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#F4B400]/50 bg-[#F4B400]/15 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 cursor-pointer"
                >
                  Demo Portrait
                </button>
              </div>
            </div>

            {sourceImgUrl && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                <img
                  src={sourceImgUrl}
                  alt="Reference to edit"
                  className="h-14 w-14 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Image-to-Image Editing Active
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Prompt instructions will transform this reference image.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSourceImgUrl(null)}
                  className="rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Prompt
              </label>
              <textarea
                rows={4}
                value={imgPrompt}
                onChange={(e) => setImgPrompt(e.target.value)}
                placeholder="Describe the studio banner, portrait edit, backdrop, or product scene..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Aspect Ratio
                </label>
                <select
                  value={imgAspectRatio}
                  onChange={(e) => setImgAspectRatio(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  {IMAGE_ASPECT_RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Resolution
                </label>
                <select
                  value={imgSize}
                  onChange={(e) => setImgSize(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  {IMAGE_SIZES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={imgSearchGrounding}
                onChange={(e) => setImgSearchGrounding(e.target.checked)}
                className="rounded border-slate-300"
              />
              Enable Web &amp; Image Search Grounding for real-world references
            </label>

            {imgError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                {imgError}
              </div>
            )}

            <button
              type="button"
              disabled={imgLoading || !imgPrompt.trim()}
              onClick={handleGenerateImage}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
            >
              {imgLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Rendering with Nano Banana 2.1...
                </>
              ) : (
                <>
                  <Wand2 className="h-4 w-4 text-[#F4B400]" />
                  {sourceImgUrl ? 'Edit Image' : 'Generate Image'}
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Generated Artwork Output
              </span>
              {generatedImgUrl && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setVidSourceImg(generatedImgUrl);
                      setActiveTab('video');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Animate Video
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseImageInCv(generatedImgUrl)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Use in CV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistCreation(
                        'image',
                        'gemini-nano-banana-2.1',
                        `Image (${imgAspectRatio} · ${imgSize})`,
                        imgPrompt,
                        generatedImgNote || 'Generated artwork saved.'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Log
                  </button>
                  <a
                    href={generatedImgUrl}
                    download={`abirstudio_nano_banana_${Date.now()}.png`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </a>
                </div>
              )}
            </div>

            <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              {generatedImgUrl ? (
                <img
                  src={generatedImgUrl}
                  alt="Generated output"
                  className="max-h-[480px] w-auto rounded-lg object-contain shadow-sm"
                />
              ) : (
                <div className="text-center text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                  Enter a prompt or upload a portrait to create high-resolution banners, backdrops, or retouched studio compositions up to 4K.
                </div>
              )}
            </div>

            {generatedImgNote && (
              <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                {generatedImgNote}
              </p>
            )}

            {generatedImgSources.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {generatedImgSources.map((s) => (
                  <a
                    key={s.uri}
                    href={s.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-[#0F4C81] hover:underline dark:border-slate-700 dark:bg-slate-800 dark:text-[#F4B400]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {s.title}
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ANIMATE IMAGES INTO VIDEO (gemini-omni-1.2-flash) */}
      {activeTab === 'video' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-900 dark:text-white">
                Omni 1.2 Flash · Image-to-Video
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  ref={vidFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleReadFileAsDataUrl(e.target.files?.[0], (url) => setVidSourceImg(url))
                  }
                />
                <button
                  type="button"
                  onClick={() => vidFileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Start Frame
                </button>
                <button
                  type="button"
                  onClick={() => setVidSourceImg(DEMO_PASSPORT_PORTRAIT_URL)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#F4B400]/50 bg-[#F4B400]/15 px-2.5 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300 cursor-pointer"
                >
                  Sample Frame
                </button>
              </div>
            </div>

            {vidSourceImg && (
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
                <img
                  src={vidSourceImg}
                  alt="Starting video frame"
                  className="h-16 w-20 rounded-md object-cover border border-slate-200 dark:border-slate-700"
                />
                <div className="flex-1 text-xs text-slate-700 dark:text-slate-200">
                  Starting frame loaded for motion animation.
                </div>
                <button
                  type="button"
                  onClick={() => setVidSourceImg(null)}
                  className="rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Motion Prompt
              </label>
              <textarea
                rows={4}
                value={vidPrompt}
                onChange={(e) => setVidPrompt(e.target.value)}
                placeholder="Describe camera movement, lighting shifts, and subject motion..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Aspect
                </label>
                <select
                  value={vidAspectRatio}
                  onChange={(e) => setVidAspectRatio(e.target.value as '16:9' | '9:16')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="16:9">16:9</option>
                  <option value="9:16">9:16</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Duration
                </label>
                <select
                  value={vidDuration}
                  onChange={(e) => setVidDuration(e.target.value as '5s' | '8s' | '10s')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="5s">5s</option>
                  <option value="8s">8s</option>
                  <option value="10s">10s</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Quality
                </label>
                <select
                  value={vidResolution}
                  onChange={(e) => setVidResolution(e.target.value as '720p' | '1080p')}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </select>
              </div>
            </div>

            {vidError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                {vidError}
              </div>
            )}

            <button
              type="button"
              disabled={vidLoading || !vidPrompt.trim()}
              onClick={handleAnimateVideo}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
            >
              {vidLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Animating Video (may take ~1-2 min)...
                </>
              ) : (
                <>
                  <Video className="h-4 w-4 text-[#F4B400]" />
                  Animate into MP4 Video
                </>
              )}
            </button>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Generated MP4 Preview
              </span>
              {generatedVideoUrl && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      persistCreation(
                        'video',
                        'gemini-omni-1.2-flash',
                        `Animated Video (${vidAspectRatio} · ${vidDuration})`,
                        vidPrompt,
                        `MP4 rendered at ${vidResolution}`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Log
                  </button>
                  <a
                    href={generatedVideoUrl}
                    download={`abirstudio_omni_${Date.now()}.mp4`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0c3d68]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download MP4
                  </a>
                </div>
              )}
            </div>

            <div className="flex min-h-[380px] items-center justify-center rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-slate-700">
              {generatedVideoUrl ? (
                <video
                  src={generatedVideoUrl}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="max-h-[460px] w-full rounded-lg"
                />
              ) : (
                <div className="text-center text-xs text-slate-400 max-w-sm">
                  Upload a photo (or import from Nano Banana 2.1) and describe smooth motion to generate an MP4 promo or portrait reel.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-TURN CHATBOT & GOOGLE SEARCH GROUNDING */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* Left Settings (4 cols) */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
                Model &amp; Role Configuration
              </h3>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Gemini Model
              </label>
              <select
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value as any)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                {CHAT_MODELS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} — {m.hint}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Assistant Role Preset
              </label>
              <select
                value={chatPersonaId}
                onChange={(e) => {
                  const id = e.target.value;
                  setChatPersonaId(id);
                  const found = CHAT_PERSONAS.find((p) => p.id === id);
                  if (found) setCustomSystemPrompt(found.instruction);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {CHAT_PERSONAS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                System Instructions
              </label>
              <textarea
                rows={4}
                value={customSystemPrompt}
                onChange={(e) => setCustomSystemPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={chatEnableSearch}
                onChange={(e) => setChatEnableSearch(e.target.checked)}
                className="rounded border-slate-300"
              />
              Enable Google Search Grounding (live web sources)
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => setChatMessages([])}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
              >
                New Conversation
              </button>
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const last = chatMessages[chatMessages.length - 1];
                    const first = chatMessages[0];
                    persistCreation(
                      chatEnableSearch ? 'search' : 'chat',
                      chatModel,
                      first.text.slice(0, 80),
                      first.text,
                      last.text
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Thread
                </button>
              )}
            </div>
          </div>

          {/* Right Chat Thread (8 cols) */}
          <div className="lg:col-span-8 flex flex-col rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 h-[560px]">
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-3"
            >
              {chatMessages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500 dark:text-slate-400 space-y-3">
                  <Bot className="h-8 w-8 text-[#0F4C81] dark:text-[#F4B400]" />
                  <p className="max-w-md">
                    Ask anything with preserved conversation context—check current Bangladesh govt job circular deadlines with Google Search, draft official shop letters, or switch to Gemini 4 Carbon for deep analysis.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      'Latest Bangladesh passport & visa photo rules',
                      'Draft a formal trade license renewal application',
                      'Teletalk govt job 300x300 photo & 300x80 signature specs',
                    ].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setChatInput(sample)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      msg.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#0F4C81] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {msg.modelUsed && (
                        <div className="mb-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {msg.modelUsed}
                        </div>
                      )}
                      {msg.text}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-700">
                          {msg.sources.map((src) => (
                            <a
                              key={src.uri}
                              href={src.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] text-[#0F4C81] border border-slate-200 hover:underline dark:bg-slate-900 dark:border-slate-600 dark:text-[#F4B400]"
                            >
                              <ExternalLink className="h-2.5 w-2.5" />
                              {src.title}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Thinking...
                </div>
              )}
            </div>

            {chatError && (
              <div className="mx-4 mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                {chatError}
              </div>
            )}

            <div className="border-t border-slate-200 p-3 dark:border-slate-800 flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendChat('chat');
                  }
                }}
                placeholder="Ask a question or verify latest circulars..."
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-[#0F4C81] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                disabled={chatLoading || !chatInput.trim()}
                onClick={() => handleSendChat('search')}
                title="Direct Google Search Lookup (Gemini 4 Hydrogen)"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                Web Search
              </button>
              <button
                type="button"
                disabled={chatLoading || !chatInput.trim()}
                onClick={() => handleSendChat('chat')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: LIVE VOICE CONVERSATION & AUDIO TRANSCRIPTION */}
      {activeTab === 'voice' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 items-start">
          {/* Left: Real-Time Voice Conversation (gemini-3.8-live) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Real-Time Voice Assistant (Gemini 3.8 Live)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bidirectional 16kHz / 24kHz low-latency spoken dialogue with interruption handling
                </p>
              </div>
              <Radio
                className={`h-4 w-4 ${
                  liveConnected ? 'text-emerald-500' : 'text-slate-400'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Voice Character
                </label>
                <select
                  disabled={liveConnected}
                  value={liveVoice}
                  onChange={(e) => setLiveVoice(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  {LIVE_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                  Conversation Focus
                </label>
                <select
                  disabled={liveConnected}
                  value={livePersona}
                  onChange={(e) => setLivePersona(e.target.value as any)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <option value="studio">Studio &amp; Customer Help</option>
                  <option value="govt_job">BD Govt Job Advisor</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!liveConnected ? (
                <button
                  type="button"
                  disabled={liveConnecting}
                  onClick={startLiveVoice}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
                >
                  {liveConnecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Connecting Microphone...
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4 text-[#F4B400]" />
                      Start Live Voice Conversation
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopLiveVoice}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                >
                  <MicOff className="h-4 w-4" />
                  End Live Voice Session
                </button>
              )}
            </div>

            {liveError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                {liveError}
              </div>
            )}

            <div className="h-[240px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2 dark:border-slate-700 dark:bg-slate-800/50">
              {liveTranscripts.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-xs text-slate-500">
                  {liveConnected
                    ? 'Listening — speak naturally in English or Bengali...'
                    : 'Click Start Live Voice Conversation to talk with AbirStudio AI hands-free.'}
                </div>
              ) : (
                liveTranscripts.map((t) => (
                  <div key={t.id} className="text-xs">
                    <span
                      className={`font-semibold ${
                        t.speaker === 'You'
                          ? 'text-[#0F4C81] dark:text-[#F4B400]'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {t.speaker}:{' '}
                    </span>
                    <span className="text-slate-800 dark:text-slate-200">{t.text}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Audio Transcription (gemini-3.5-transcribe) */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Audio &amp; Dictation Transcriber (Gemini 3.5 Transcribe)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record customer instructions or upload MP3/WAV/M4A/WEBM recordings into editable text
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMicRecord}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  recordingAudio
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {recordingAudio ? (
                  <>
                    <Square className="h-3.5 w-3.5" />
                    Stop Recording
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-[#0F4C81] dark:text-[#F4B400]" />
                    Record Mic Clip
                  </>
                )}
              </button>

              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) =>
                  handleReadFileAsDataUrl(e.target.files?.[0], (url, name) => {
                    setAudioDataUrl(url);
                    setAudioFileName(name);
                  })
                }
              />
              <button
                type="button"
                onClick={() => audioFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Audio File
              </button>
            </div>

            {audioDataUrl && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2 dark:border-slate-700 dark:bg-slate-800/60">
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate">
                  Ready: {audioFileName}
                </div>
                <audio controls src={audioDataUrl} className="w-full h-9" />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
                Optional Context / Language Hint
              </label>
              <input
                type="text"
                value={audioPromptHint}
                onChange={(e) => setAudioPromptHint(e.target.value)}
                placeholder="e.g. Bengali customer dictation for a CV or visa letter"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </div>

            {transcribeError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
                {transcribeError}
              </div>
            )}

            <button
              type="button"
              disabled={transcribing || !audioDataUrl}
              onClick={handleTranscribe}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0c3d68] disabled:opacity-50 cursor-pointer"
            >
              {transcribing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Transcribing with Gemini 3.5...
                </>
              ) : (
                <>
                  <AudioLines className="h-4 w-4 text-[#F4B400]" />
                  Transcribe Audio
                </>
              )}
            </button>

            {transcriptResult && (
              <div className="space-y-2">
                <textarea
                  rows={5}
                  value={transcriptResult}
                  onChange={(e) => setTranscriptResult(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setChatInput(transcriptResult);
                      setActiveTab('chat');
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Send to Gemini Chat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      persistCreation(
                        'transcribe',
                        'gemini-3.5-transcribe',
                        audioFileName || 'Audio Transcript',
                        audioPromptHint || 'Audio transcription',
                        transcriptResult
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Transcript
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved AI Studio Creations Log */}
      {savedCreations.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Saved AI Studio Notes &amp; History ({savedCreations.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {savedCreations.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCreation(item.id)}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                      title="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {item.kind.toUpperCase()} · {item.model}
                  </div>
                  <p className="line-clamp-3 text-[11px] text-slate-600 dark:text-slate-300">
                    {item.summary || item.prompt}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
