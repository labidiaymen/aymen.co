// Next token
// ==========
//
// A small language model writes an answer in the browser, one token at a time.
// For every token it writes, this module also records the chances the model
// gave to the other tokens it could have written at that point. The page
// shows those chances under each token, and a tap on one of them asks the
// model to write the rest of the answer again from that point.
//
// What runs where
// ---------------
// - The model is SmolLM2-135M-Instruct (Apache 2.0), a small open model from
//   Hugging Face: https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct
// - transformers.js (Hugging Face's JavaScript library) downloads the model
//   files and runs them with ONNX Runtime Web, inside the visitor's browser.
// - With WebGPU the model runs on the graphics card. Without it, the model
//   runs on the processor through WebAssembly.
// - The files download only when the visitor asks for them, and the browser
//   keeps them for the next visit. Nothing the visitor types leaves the page.
//
// What the page imports from here
// -------------------------------
// - probe()     finds out whether this browser has WebGPU.
// - sizeMB()    gives the download size for the button label.
// - load()      downloads the tokenizer and the model.
// - write()     writes an answer and reports every token with its choices.
//
// Tokens
// ------
// A model does not write whole words. Its tokenizer cuts text into pieces
// from a fixed list, the vocabulary. A common word is usually one piece, and
// a rare word is two or three. Every piece has a number, its token id.

import {
  AutoTokenizer,
  AutoModelForCausalLM,
  LogitsProcessor,
  LogitsProcessorList,
  InterruptableStoppingCriteria,
  StoppingCriteriaList,
  Tensor,
  env,
} from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm";

/** The model on the Hugging Face Hub. */
const MODEL_ID = "HuggingFaceTB/SmolLM2-135M-Instruct";

// Always fetch the model from the Hub, never from this site's own folders.
env.allowLocalModels = false;

// Without WebGPU, the model runs in WebAssembly. By default that runs on the
// page's main thread, which then cannot draw anything until the whole answer
// is finished. "proxy" moves it into a web worker, so the page stays free to
// show each token the moment it is written.
env.backends.onnx.wasm.proxy = true;

// ---------------------------------------------------------------------------
// Reading the chances at every step
// ---------------------------------------------------------------------------

/**
 * At every step of writing, the model gives a score, called a logit, to every
 * token in its vocabulary. transformers.js then passes those scores through a
 * list of "logits processors" before it draws the next token. Temperature is
 * one of them.
 *
 * This processor is added last in that list, so it sees exactly the scores
 * the draw will use. It changes nothing. It only reads:
 *
 * 1. It turns the scores into probabilities with a softmax, so that they are
 *    all between 0 and 1 and add up to 1.
 * 2. It keeps the few most likely tokens, the choices shown on the page.
 * 3. It reports the token drawn at the step before, which is now the last
 *    token of the input, together with the probability it had.
 *
 * The token drawn is not always among the most likely few, because the draw
 * is random. That is why the full set of probabilities from the step before
 * is kept: to read the chance of whichever token came out.
 */
class ChanceRecorder extends LogitsProcessor {
  /**
   * @param {number} choicesToKeep how many of the most likely tokens to keep.
   * @param {(step: {previousTokenId: number, previousProbability: number|null, topChoices: {id: number, p: number}[]}) => void} onStep
   *   called once per step with what was read.
   */
  constructor(choicesToKeep, onStep) {
    super();
    this.choicesToKeep = choicesToKeep;
    this.onStep = onStep;
    /** The probabilities of every token at the step before, or null at the first step. */
    this.previousProbabilities = null;
  }

  /**
   * Called by transformers.js once per step.
   * @param {bigint[][]} inputIds every token so far: the question, the answer so far.
   * @param {Tensor} logits the scores, one row per token position. Only the last row matters.
   * @returns {Tensor} the same scores, unchanged.
   */
  _call(inputIds, logits) {
    const vocabularySize = logits.dims.at(-1);
    const scores = logits.data;
    // The scores for the next token are the last row of the tensor.
    const lastRowStart = scores.length - vocabularySize;

    // Softmax. Subtracting the highest score first keeps Math.exp from
    // overflowing. It does not change the result.
    let highestScore = -Infinity;
    for (let tokenId = 0; tokenId < vocabularySize; tokenId++) {
      if (scores[lastRowStart + tokenId] > highestScore) highestScore = scores[lastRowStart + tokenId];
    }
    const probabilities = new Float32Array(vocabularySize);
    let total = 0;
    for (let tokenId = 0; tokenId < vocabularySize; tokenId++) {
      const weight = Math.exp(scores[lastRowStart + tokenId] - highestScore);
      probabilities[tokenId] = weight;
      total += weight;
    }
    for (let tokenId = 0; tokenId < vocabularySize; tokenId++) probabilities[tokenId] /= total;

    // The most likely few, kept in a short list sorted from most to least likely.
    const topChoices = [];
    for (let tokenId = 0; tokenId < vocabularySize; tokenId++) {
      const probability = probabilities[tokenId];
      const listHasRoom = topChoices.length < this.choicesToKeep;
      if (listHasRoom || probability > topChoices[topChoices.length - 1].p) {
        topChoices.push({ id: tokenId, p: probability });
        topChoices.sort((a, b) => b.p - a.p);
        if (topChoices.length > this.choicesToKeep) topChoices.pop();
      }
    }

    // The last input token is the one drawn at the step before.
    const tokensSoFar = inputIds[0];
    const previousTokenId = Number(tokensSoFar[tokensSoFar.length - 1]);
    this.onStep({
      previousTokenId,
      previousProbability: this.previousProbabilities ? this.previousProbabilities[previousTokenId] : null,
      topChoices,
    });

    this.previousProbabilities = probabilities;
    return logits;
  }
}

// ---------------------------------------------------------------------------
// Finding out what this browser can run
// ---------------------------------------------------------------------------

/**
 * Asks the browser for a WebGPU adapter, the handle to the graphics card.
 *
 * @returns {Promise<{webgpu: boolean, f16: boolean, error?: string}>}
 *   webgpu: the browser has a usable graphics card through WebGPU.
 *   f16:    that card supports 16-bit floats in its shaders ("shader-f16").
 */
export async function probe() {
  const gpuSupport = { webgpu: false, f16: false };
  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) {
        gpuSupport.webgpu = true;
        gpuSupport.f16 = adapter.features.has("shader-f16");
      }
    } catch (error) {
      gpuSupport.error = String(error);
    }
  }
  return gpuSupport;
}

/**
 * The download size, in megabytes, of the model file this browser will use.
 *
 * The model comes in several quantised versions: its numbers are stored with
 * fewer bits, which makes the file smaller at a small cost in quality.
 * - q4f16 (4-bit weights, 16-bit maths) is the smallest, but needs shader-f16.
 * - q4    (4-bit weights, 32-bit maths) is for graphics cards without it.
 * - q8    (8-bit weights) is the version for WebAssembly on the processor.
 *
 * @param {{webgpu: boolean, f16: boolean}} gpuSupport what probe() found.
 * @param {boolean} [forceWasm] true to use the processor even with WebGPU.
 */
export const sizeMB = (gpuSupport, forceWasm) =>
  gpuSupport.webgpu && !forceWasm ? (gpuSupport.f16 ? 118 : 182) : 137;

// ---------------------------------------------------------------------------
// Loading the model
// ---------------------------------------------------------------------------

/**
 * Downloads the tokenizer and the model, or reads them from the browser's
 * cache after the first visit.
 *
 * @param {{webgpu: boolean, f16: boolean}} gpuSupport what probe() found.
 * @param {boolean} forceWasm true to run on the processor even with WebGPU,
 *   used when WebGPU was found but failed to start.
 * @param {(loadedBytes: number, totalBytes: number) => void} onProgress
 *   called as the files arrive, with the totals across all files.
 * @returns the loaded model, ready for write():
 *   tokenizer, model, special (the ids of control tokens such as the end of
 *   an answer), device ("webgpu" or "wasm"), dtype (the version loaded) and
 *   seconds (how long loading took).
 */
export async function load(gpuSupport, forceWasm, onProgress) {
  const device = gpuSupport.webgpu && !forceWasm ? "webgpu" : "wasm";
  const dtype = device === "webgpu" ? (gpuSupport.f16 ? "q4f16" : "q4") : "q8";

  // transformers.js reports progress per file. Add them up for one bar.
  const bytesPerFile = {};
  const progress_callback = (event) => {
    if (event.status === "progress" && event.total) bytesPerFile[event.file] = [event.loaded, event.total];
    let loadedBytes = 0, totalBytes = 0;
    for (const file in bytesPerFile) {
      loadedBytes += bytesPerFile[file][0];
      totalBytes += bytesPerFile[file][1];
    }
    onProgress(loadedBytes, totalBytes);
  };

  const startedAt = performance.now();
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID, { progress_callback });
  const model = await AutoModelForCausalLM.from_pretrained(MODEL_ID, { device, dtype, progress_callback });
  // Control tokens mark things like the end of an answer. They have no text.
  const special = new Set(tokenizer.all_special_ids || []);
  return { tokenizer, model, special, device, dtype, seconds: (performance.now() - startedAt) / 1000 };
}

/** Wraps a list of token ids as the [1, length] int64 tensor the model takes. */
const tokenIdsToTensor = (tokenIds) =>
  new Tensor("int64", BigInt64Array.from(tokenIds.map((tokenId) => BigInt(tokenId))), [1, tokenIds.length]);

// ---------------------------------------------------------------------------
// Writing an answer
// ---------------------------------------------------------------------------

/**
 * Writes an answer to a question, and reports every token as it is written.
 *
 * To rewrite from a chosen point, pass the tokens to keep as prefix. The
 * model then sees the question followed by those tokens, and carries on
 * writing after them.
 *
 * @param {ReturnType<typeof load> extends Promise<infer T> ? T : never} loaded what load() returned.
 * @param {object} options
 * @param {string} options.prompt the question, as the visitor typed it.
 * @param {number[]} [options.prefix] token ids already written, to keep.
 * @param {number} [options.temperature] below 1 makes the top token more
 *   likely, above 1 gives the others more of a chance.
 * @param {number} [options.k] how many of the most likely tokens to report
 *   at each step.
 * @param {number} [options.max] the most new tokens to write.
 * @param {(step: object) => void} onStep called once per new token with:
 *   id     the token id written.
 *   text   its text ("" for a control token).
 *   p      the probability it had when it was drawn.
 *   end    true if it is the token that ends the answer.
 *   top    the most likely tokens at that step: {id, p, text, end}.
 *   rank   where the written token sits in top (0 is the most likely,
 *          -1 if it was not among them).
 * @returns {{promise: Promise<{tokens: number, perSecond: number, stopped: boolean}>, stop: () => void}}
 *   promise settles when writing ends, with how many tokens were written,
 *   how many per second, and whether stop() ended it early.
 */
export function write(loaded, { prompt, prefix = [], temperature = 0.8, k: choicesToKeep = 6, max: maxNewTokens = 64 }, onStep) {
  const stopper = new InterruptableStoppingCriteria();

  const promise = (async () => {
    // The chat template wraps the question the way the model was trained to
    // read it, and ends with the marker that says the answer starts here.
    const chat = loaded.tokenizer.apply_chat_template(
      [{ role: "user", content: prompt }],
      { add_generation_prompt: true, return_dict: true },
    );
    const inputTokenIds = [...chat.input_ids.tolist()[0].map(Number), ...prefix];

    const isControlToken = (tokenId) => loaded.special.has(tokenId);
    const tokenText = (tokenId) => (isControlToken(tokenId) ? "" : loaded.tokenizer.decode([tokenId]));

    // The recorder sees the choices for a step before that step's token is
    // drawn, and only learns which token was drawn at the next step. So the
    // choices wait here until their token is known.
    let choicesWaitingForToken = null;
    let firstStepAt = 0;
    let tokensWritten = 0;

    /** Reports one written token, joined with the choices it was drawn from. */
    const reportToken = (tokenId, probability) => {
      if (!choicesWaitingForToken) return;
      const step = {
        ...choicesWaitingForToken,
        id: tokenId,
        p: probability,
        text: tokenText(tokenId),
        end: isControlToken(tokenId),
      };
      step.rank = step.top.findIndex((choice) => choice.id === tokenId);
      choicesWaitingForToken = null;
      tokensWritten++;
      onStep(step);
    };

    const recorder = new ChanceRecorder(choicesToKeep, ({ previousTokenId, previousProbability, topChoices }) => {
      if (!firstStepAt) firstStepAt = performance.now();
      // The token drawn at the step before is now known: report it.
      reportToken(previousTokenId, previousProbability);
      // Then hold this step's choices until the next step reveals its token.
      choicesWaitingForToken = {
        top: topChoices.map((choice) => ({
          ...choice,
          text: tokenText(choice.id),
          end: isControlToken(choice.id),
        })),
      };
    });

    const logits_processor = new LogitsProcessorList();
    logits_processor.push(recorder);
    const stopping_criteria = new StoppingCriteriaList();
    stopping_criteria.push(stopper);

    const output = await loaded.model.generate({
      input_ids: tokenIdsToTensor(inputTokenIds),
      attention_mask: tokenIdsToTensor(inputTokenIds.map(() => 1)),
      max_new_tokens: maxNewTokens,
      do_sample: true, // draw at random by the probabilities, instead of always taking the top token
      temperature,
      top_k: 0, // 0 turns off the top-k filter, so every token keeps its chance
      logits_processor,
      stopping_criteria,
    });

    // The last token drawn never gets a next step to reveal it. Read it from
    // the output, and its probability from the recorder's last step.
    const allTokenIds = output.tolist()[0].map(Number);
    if (choicesWaitingForToken && allTokenIds.length > inputTokenIds.length) {
      const lastTokenId = allTokenIds[allTokenIds.length - 1];
      reportToken(lastTokenId, recorder.previousProbabilities ? recorder.previousProbabilities[lastTokenId] : null);
    }

    // Speed is counted from the first step, so loading and reading the
    // question are left out. The first token is left out for the same reason.
    const seconds = firstStepAt ? (performance.now() - firstStepAt) / 1000 : 0;
    return {
      tokens: tokensWritten,
      perSecond: tokensWritten > 1 && seconds ? (tokensWritten - 1) / seconds : 0,
      stopped: stopper.interrupted,
    };
  })();

  return { promise, stop: () => stopper.interrupt() };
}
