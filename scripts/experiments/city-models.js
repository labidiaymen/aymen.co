// The two downloaded models of the City, loaded only when the visitor asks.
//
// The language model picks a way at a crossing. It is not asked to write:
// the page reads the chance it gives to each way as the next word, like the
// maze. The vision model finds people in the windshield camera.
//
// Both run with transformers.js, from the Hugging Face Hub. The browser
// keeps the files after the first download.

import { pipeline, RawImage } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";
import { MODELS, probe, loadModel, scoreWords, dtypeFor } from "./small-model.js";
import { TURN_ANSWER } from "./city-core.js";

export const LANGUAGE = "smollm2-360m";
export const LANGUAGE_NAME = MODELS[LANGUAGE].name;
export const languageMb = async () => MODELS[LANGUAGE].mb[dtypeFor(await probe(), false)];

export async function loadLanguage(onProgress) {
  const gpu = await probe();
  const make = (loaded) => ({
    name: LANGUAGE_NAME,
    device: loaded.device,
    async choose(prompt, opts) {
      const chances = await scoreWords(loaded, prompt, opts, TURN_ANSWER);
      // The way it gives the most chance.
      const pick = opts.reduce((a, b) => (chances[b] > chances[a] ? b : a));
      return { pick, chances };
    },
  });
  // The graphics card first, if there is one. A first question checks that it
  // really answers: on some browsers it loads and then fails. Then the processor.
  if (gpu.webgpu) {
    try {
      const m = make(await loadModel(LANGUAGE, gpu, false, onProgress));
      await m.choose("Answer with one word: left or right.", ["left", "right"]);
      return m;
    } catch (e) { console.warn("The graphics card did not run the model, trying the processor.", e); }
  }
  return make(await loadModel(LANGUAGE, gpu, true, onProgress));
}

// DETR with a ResNet-50 backbone, trained on the COCO photos. Its 8-bit
// version is 43 MB. It runs on the processor, through WebAssembly.
export const VISION = "Xenova/detr-resnet-50";
export const VISION_MB = 43;

export async function loadVision(onProgress) {
  const files = {};
  const progress_callback = (e) => {
    if (e.status === "progress" && e.total) files[e.file] = [e.loaded, e.total];
    let a = 0, b = 0;
    for (const f in files) { a += files[f][0]; b += files[f][1]; }
    onProgress?.(a, b);
  };
  const det = await pipeline("object-detection", VISION, { dtype: "q8", device: "wasm", progress_callback });
  return {
    async detect(canvas) {
      const image = RawImage.fromCanvas(canvas);
      return det(image, { threshold: 0.6 });
    },
  };
}
