// The vision-language model for the Warehouse: Florence-2 base, in the
// browser. Loaded only when the visitor runs it live.
//
// It is asked one question per picture: where are a red box, a blue box, a
// green box and a yellow box. It answers with a box in the picture for each
// phrase it finds.

import { Florence2ForConditionalGeneration, AutoProcessor, RawImage, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

env.allowLocalModels = false;
env.backends.onnx.wasm.proxy = true;

export const MODEL = "onnx-community/Florence-2-base-ft";
export const NAME = "Florence-2 base";
export const MB = 275;
export const TASK = "<CAPTION_TO_PHRASE_GROUNDING>";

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
    /** Reads the canvas and returns [[phrase, xmin, ymin, xmax, ymax], ...] in pixels. */
    async ask(canvas, phrases) {
      const image = await RawImage.fromCanvas(canvas);
      const vision = await processor(image);
      const text = processor.tokenizer(processor.construct_prompts(TASK + phrases));
      const ids = await model.generate({ ...text, ...vision, max_new_tokens: 400 });
      const raw = processor.batch_decode(ids, { skip_special_tokens: false })[0];
      const res = processor.post_process_generation(raw, TASK, image.size)[TASK] ?? { bboxes: [], labels: [] };
      return res.bboxes.map((b, i) => [res.labels[i] ?? "", ...b.map((v) => Math.round(v))]);
    },
  };
}
