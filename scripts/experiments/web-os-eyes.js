// The screen reader for the Web OS's Screen mode: Florence-2 base, in the
// browser. The same model, files and loading as the Warehouse
// (warehouse-model.js), asked for another task: <OCR_WITH_REGION>, which
// reads every piece of text in a picture with the box around it. The
// agent gives it two parts of the screen: the desktop's names and the window
// at the front.
//
// Loaded only when the visitor runs Screen mode live. The browser keeps the
// files, so a visitor who ran the Warehouse already has them.

import { Florence2ForConditionalGeneration, AutoProcessor, RawImage, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

env.allowLocalModels = false;
env.backends.onnx.wasm.proxy = true;
// All the processor's cores: the two models never run at the same time.
env.backends.onnx.wasm.numThreads = Math.min(navigator.hardwareConcurrency || 4, 8);

export const MODEL = "onnx-community/Florence-2-base-ft";
export const NAME = "Florence-2 base";
// The four q8 files, from the Hub listing.
export const MB = 275;
const TASK = "<OCR_WITH_REGION>";

/** progress(loaded, total) in bytes, over all the files. */
export async function load(progress) {
  const files = {};
  const cb = (p) => {
    if (p.status !== "progress" || !p.total) return;
    files[p.file] = [p.loaded, p.total];
    const all = Object.values(files);
    progress?.(all.reduce((a, f) => a + f[0], 0), all.reduce((a, f) => a + f[1], 0));
  };
  const model = await Florence2ForConditionalGeneration.from_pretrained(MODEL, { dtype: "q8", device: "wasm", progress_callback: cb });
  const processor = await AutoProcessor.from_pretrained(MODEL);
  return {
    /**
     * Reads the canvas, writing at most max tokens. Returns {ms, items: [[text, x, y, w, h], ...]}, each
     * box in the canvas's pixels, x and y its top left corner.
     */
    async read(canvas, max = 512) {
      const t0 = performance.now();
      const image = await RawImage.fromCanvas(canvas);
      const vision = await processor(image);
      const text = processor.tokenizer(processor.construct_prompts(TASK));
      const ids = await model.generate({ ...text, ...vision, max_new_tokens: max });
      const raw = processor.batch_decode(ids, { skip_special_tokens: false })[0];
      const res = processor.post_process_generation(raw, TASK, image.size)[TASK] ?? { quad_boxes: [], labels: [] };
      const items = [];
      res.quad_boxes.forEach((q, i) => {
        const label = (res.labels[i] ?? "").replace(/<\/?s>|<pad>/g, "").trim();
        if (!label) return;
        const xs = [q[0], q[2], q[4], q[6]], ys = [q[1], q[3], q[5], q[7]];
        const x = Math.min(...xs), y = Math.min(...ys);
        items.push([label, Math.round(x), Math.round(y), Math.round(Math.max(...xs) - x), Math.round(Math.max(...ys) - y)]);
      });
      return { ms: Math.round(performance.now() - t0), items };
    },
  };
}
