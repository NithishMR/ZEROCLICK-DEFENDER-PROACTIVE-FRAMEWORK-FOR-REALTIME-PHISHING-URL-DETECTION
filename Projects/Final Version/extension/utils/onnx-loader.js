// onnx-loader.js
import * as ort from "../onnx/ort.all.min.mjs";

console.log("ESM Loaded ORT:", ort);

/* IMPORTANT: runtime config must be set AFTER import */
ort.env.wasm.wasmPaths = chrome.runtime.getURL("onnx/");
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = false;
ort.env.wasm.proxy = false;
ort.env.logLevel = 'error'; // Suppress warnings like "Unknown CPU vendor" from reaching extension errors
ort.env.debug = false;

let session = null;
let loadingPromise = null;

export async function loadModel() {
    if (session) return session;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
        // Temporary console override to swallow the "Unknown CPU vendor" early warning 
        // which often bypasses internal log levels in some WASM builds.
        const originalWarn = console.warn;
        console.warn = (...args) => {
            if (args[0] && typeof args[0] === 'string' && args[0].includes('Unknown CPU vendor')) return;
            originalWarn(...args);
        };

        try {
            console.log("Creating ONNX Inference Session...");
            session = await ort.InferenceSession.create(
                chrome.runtime.getURL("models/risk_model_v1.onnx"),
                { executionProviders: ["wasm"] }
            );
            console.log("ONNX Session created successfully.");
            return session;
        } catch (error) {
            console.error("Failed to load ONNX model:", error);
            loadingPromise = null;
            throw error;
        } finally {
            console.warn = originalWarn; // Restore console
        }
    })();

    return loadingPromise;
}


// Global queue to serialize inference runs and avoid concurrent session state errors
let inferenceQueue = Promise.resolve();

export async function runModel(features) {
    const activeSession = await loadModel();

    // Features must be a flat Float32Array
    const tensor = new ort.Tensor(
        "float32",
        Float32Array.from(features),
        [1, features.length]
    );

    // Detect input name dynamically from model
    const inputName = activeSession.inputNames[0] || "input";

    // Queue the inference to prevent concurrent runs on the same session
    const nextInference = inferenceQueue.then(async () => {
        try {
            const feeds = {};
            feeds[inputName] = tensor;
            return await activeSession.run(feeds);
        } catch (error) {
            console.error("Inference error:", error);
            throw error;
        }
    });

    // Update global queue - ensure next inference can proceed even if this one fails
    inferenceQueue = nextInference
        .then(() => Promise.resolve())
        .catch(() => Promise.resolve());

    return nextInference;
}


