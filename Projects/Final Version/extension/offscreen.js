// offscreen.js
import { runModel, loadModel } from './utils/onnx-loader.js';

/**
 * Recursive function to convert ONNX outputs (including BigInt, Tensors, TypedArrays)
 * into a JSON-serializable object.
 */
function makeSerializable(obj) {
    if (typeof obj === "bigint") return Number(obj);

    if (obj && ArrayBuffer.isView(obj)) {
        return Array.from(obj).map(makeSerializable);
    }

    if (Array.isArray(obj)) {
        return obj.map(makeSerializable);
    }

    if (obj && typeof obj === "object") {
        const newObj = {};
        for (const k in obj) {
            newObj[k] = makeSerializable(obj[k]);
        }
        return newObj;
    }

    return obj;
}


loadModel().catch(err => console.error("Offscreen: Prefetch failed", err));

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'run_model') {
        (async () => {
            try {
                console.log("Offscreen: Running inference...");
                const results = await runModel(message.features);
                console.log("Offscreen: Inference complete. Output keys:", Object.keys(results));

                const serializable = makeSerializable(results);
                sendResponse({ success: true, result: serializable });
            } catch (error) {

                console.error("Offscreen Error:", error);
                sendResponse({ success: false, error: error.message || error.toString() });
            }
        })();
        return true;
    }
});

