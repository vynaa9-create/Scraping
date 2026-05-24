/**
 * 【 SparkPix Free HD Upscale 】
 * Creator  : rhmt
 * Base     : https://sparkpix(.)ai/
 * Category : Upscaler
 * Desc     : Free HD image upscaler 4K/6K/8K + optional face enhancement
 * Channel  : https://whatsapp.com/channel/0029VbBjyjlJ93wa6hwSWa0p
 * Note : atur sendiri
 */
import { readFile, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";

const API = "https://sparkpix.ai/api/free-hd-upscale";
const REFERER = "https://sparkpix.ai/aitools/free-hd-upscaler";

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1503023345310-bd7c1de61c7d?w=900&q=90";

const UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36";

function mimeFromPath(filePath = "") {
  const ext = extname(filePath).toLowerCase();

  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";

  return "image/jpeg";
}

function parseQuality(input = "4k") {
  const raw = String(input).toLowerCase().replace(/\s+/g, "");

  if (["8k", "4", "4x"].includes(raw)) {
    return { quality: "8K", scale: "4" };
  }

  if (["6k", "3", "3x"].includes(raw)) {
    return { quality: "6K", scale: "3" };
  }

  return { quality: "4K", scale: "2" };
}

function parseBool(value) {
  const raw = String(value ?? "false").toLowerCase();
  return ["true", "1", "yes", "on", "--face"].includes(raw);
}

async function inputToFile(input, options = {}) {
  if (/^https?:\/\//i.test(input)) {
    const res = await fetch(input, {
      headers: {
        accept: "image/*,/**;q=0.8",
        "user-agent": UA
      }
    });

    if (!res.ok) {
      throw new Error(`Gagal fetch image URL: ${res.status}`);
    }

    const arr = await res.arrayBuffer();
    const mime = res.headers.get("content-type") || "image/jpeg";

    return {
      blob: new Blob([arr], { type: mime }),
      filename: options.fileName || "image.jpg",
      mime,
      size: arr.byteLength,
      source: input
    };
  }

  const buffer = await readFile(input);
  const mime = options.mimeType || mimeFromPath(input);

  return {
    blob: new Blob([buffer], { type: mime }),
    filename: options.fileName || basename(input),
    mime,
    size: buffer.length,
    source: input
  };
}

async function downloadResult(url, output = "sparkpix-output.png") {
  const res = await fetch(url, {
    headers: {
      "user-agent": UA
    }
  });

  if (!res.ok) {
    throw new Error(`Gagal download result: ${res.status}`);
  }

  const buffer = Buffer.from(await res.arrayBuffer());
  await writeFile(output, buffer);

  return {
    file: output,
    size: buffer.length
  };
}

export function sparkpixDownloadUrl(resultUrl) {
  return `https://sparkpix.ai/api/download-image?url=${encodeURIComponent(resultUrl)}`;
}

export async function sparkpixHdUpscale(input = DEFAULT_IMAGE, options = {}) {
  const { quality, scale } = parseQuality(options.quality || options.resolution || "4k");
  const faceEnhance = parseBool(options.faceEnhance);

  const image = await inputToFile(input, options);

  const form = new FormData();
  form.append("file", image.blob, image.filename);
  form.append("scale", scale);
  form.append("face_enhance", String(faceEnhance));

  const started = Date.now();

  const res = await fetch(API, {
    method: "POST",
    headers: {
      accept: "*/*",
      origin: "https://sparkpix.ai",
      referer: REFERER,
      "user-agent": UA
    },
    body: form
  });

  const text = await res.text();

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  if (!res.ok || !json?.success || !json?.resultUrl) {
    throw new Error(JSON.stringify({
      status_code: res.status,
      response: json || text.slice(0, 500)
    }));
  }

  const output = {
    status: true,
    code: res.status,
    service: "sparkpix-free-hd-upscale",
    endpoint: API,
    input: {
      source: image.source,
      filename: image.filename,
      mime: image.mime,
      size: image.size
    },
    options: {
      quality,
      scale,
      face_enhance: faceEnhance
    },
    result_url: json.resultUrl,
    download_url: sparkpixDownloadUrl(json.resultUrl),
    processing_time: json.processingTime ?? Date.now() - started
  };

  if (options.save) {
    output.saved = await downloadResult(
      json.resultUrl,
      typeof options.save === "string" ? options.save : `sparkpix-${quality.toLowerCase()}.png`
    );
  }

  return output;
}

export default sparkpixHdUpscale;

function parseArgs(argv) {
  const input = argv[2] || process.env.IMAGE_URL || DEFAULT_IMAGE;
  const quality = argv[3] || process.env.QUALITY || process.env.RESOLUTION || "4k";

  return {
    input,
    quality,
    faceEnhance:
      argv.includes("--face") ||
      argv.includes("--face-enhance") ||
      process.env.FACE_ENHANCE === "true",
    save: argv.includes("--save")
      ? `sparkpix-${String(quality).toLowerCase()}.png`
      : false
  };
}

async function main() {
  try {
    const args = parseArgs(process.argv);
    const result = await sparkpixHdUpscale(args.input, args);
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.log(JSON.stringify({
      status: false,
      code: 500,
      service: "sparkpix-free-hd-upscale",
      error: err.message
    }, null, 2));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
