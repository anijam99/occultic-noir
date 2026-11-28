/// <reference lib="webworker" />
/**
 * Free, in-browser speech-to-text: Whisper (tiny, English) via transformers.js, run in a worker so the game never
 * stutters. The model (~40 MB, quantised) downloads from the Hugging Face hub the first time and is cached by the
 * browser after that. Used only when Inworld speech-to-text is out of credits, unconfigured or failing, and the
 * browser's own speech recognition heard nothing.
 */
import { pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

export const WHISPER_MODEL = 'onnx-community/whisper-tiny.en';
let asr: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const load = () => (asr ??= pipeline('automatic-speech-recognition', WHISPER_MODEL, { dtype: 'q8', device: 'wasm' }) as Promise<AutomaticSpeechRecognitionPipeline>);

type Msg = { id: number; type: 'load' } | { id: number; type: 'transcribe'; audio: Float32Array };
self.onmessage = async (e: MessageEvent<Msg>) => {
  const { id } = e.data;
  try {
    const run = await load();
    if (e.data.type === 'load') { self.postMessage({ id, ready: true }); return; }
    const out = await run(e.data.audio);
    const text = (Array.isArray(out) ? out.map(o => o.text).join(' ') : out.text).trim();
    self.postMessage({ id, text });
  } catch (err) {
    asr = null; // let a later attempt retry the download
    self.postMessage({ id, error: String((err as Error)?.message ?? err).slice(0, 200) });
  }
};
