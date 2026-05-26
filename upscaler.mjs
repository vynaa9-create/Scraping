/**
 * 【 SparkPix Free HD Upscale v2 】
 * Creator  : rhmt
 * Base     : https://sparkpix(.)ai/
 * Category : AI Tools / Upscaler / Scraper
 * Desc     : Upload image ke SparkPix via signed URL lalu proses upscale 4K/6K/8K
 * Channel  : https://whatsapp.com/channel/0029VbBjyjlJ93wa6hwSWa0p
 * Note : Flow confirmed:
 *        1) /api/upload-url
 *        2) PUT ke uploadUrl
 *        3) /api/free-hd-upscale dengan JSON
 */

import { readFile, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";

const BASE = "https://sparkpix.ai";
const API_UPLOAD_URL = `${BASE}/api/upload-url`;
const API_UPSCALE = `${BASE}/api/free-hd-upscale`;
const API_DOWNLOAD = `${BASE}/api/download-image`;

const DEFAULT_IMAGE =
  "https://images.unsplash.com/photo-1503023345310-bd7c1de61c7d?w=900&q=90";

const UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36";

function mimeFromPath(filePath = "") {
  const ext = extname(filePath).toLowerCase();

  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  if (ext === ".gif") return "image/gif";

  return "image/jpeg";
}

function parseQuality(input = "4k") {
  const raw = String(input).toLowerCase().replace(/\s+/g, "");

  if (["8k", "4", "4x"].includes(raw)) {
    return { quality: "8K", scale: 4 };
  }

  if (["6k", "3", "3x"].includes(raw)) {
    return { quality: "6K", scale: 3 };
  }

  return { quality: "4K", scale: 2 };
}

function parseBool(value) {
  const raw = String(value ?? "false").toLowerCase();
  return ["true", "1", "yes", "on"].includes(raw);
}

function downloadUrl(resultUrl) {
  return `${API_DOWNLOAD}?url=${encodeURIComponent(resultUrl)}`;
}

async function inputToBuffer(input, options = {}) {
  if (/^https?:\/\//i.test(input)) {
    const res = await fetch(input, {
      headers: {
        accept: "image/*,*/*;q=0.8",
        "user-agent": UA
      }
    });

    if (!res.ok) {
      throw new Error(`Gagal fetch image URL: ${res.status}`);
    }

    const arr = await res.arrayBuffer();
    const mime = res.headers.get("content-type") || "image/jpeg";

    return {
      buffer: Buffer.from(arr),
      filename: options.fileName || "image.jpg",
      mime,
      size: arr.byteLength,
      source: input
    };
  }

  const buffer = await readFile(input);
  const mime = options.mimeType || mimeFromPath(input);

  return {
    buffer,
    filename: options.fileName || basename(input),
    mime,
    size: buffer.length,
    source: input
  };
}

async function getUploadUrl(file) {
  const res = await fetch(API_UPLOAD_URL, {
    method: "POST",
    headers: {
      accept: "*/*",
      "content-type": "application/json",
      origin: BASE,
      referer: `${BASE}/aitools/free-hd-upscaler`,
      "user-agent": UA
    },
    body: JSON.stringify({
      contentType: file.mime,
      size: file.size,
      fileName: file.filename
    })
  });

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.success || !json?.uploadUrl || !json?.publicUrl) {
    throw new Error(JSON.stringify({
      step: "get_upload_url",
      status_code: res.status,
      response: json
    }));
  }

  return json;
}

async function putToSignedUrl(uploadUrl, file) {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "content-type": file.mime,
      "content-length": String(file.size)
    },
    body: file.buffer
  });

  const text = await res.text().catch(() => "");

  if (!res.ok) {
    throw new Error(JSON.stringify({
      step: "put_signed_url",
      status_code: res.status,
      response: text.slice(0, 500)
    }));
  }

  return {
    status: true,
    status_code: res.status
  };
}

async function processUpscale(imageUrl, options = {}) {
  const { quality, scale } = parseQuality(options.quality || options.resolution || "4k");
  const faceEnhance = parseBool(options.faceEnhance);

  const started = Date.now();

  const res = await fetch(API_UPSCALE, {
    method: "POST",
    headers: {
      accept: "*/*",
      "content-type": "application/json",
      origin: BASE,
      referer: `${BASE}/aitools/free-hd-upscaler`,
      "user-agent": UA
    },
    body: JSON.stringify({
      imageUrl,
      scale,
      face_enhance: faceEnhance
    })
  });

  const json = await res.json().catch(() => null);

  if (!res.ok || !json?.success || !json?.resultUrl) {
    throw new Error(JSON.stringify({
      step: "process_upscale",
      status_code: res.status,
      response: json
    }));
  }

  return {
    quality,
    scale,
    faceEnhance,
    resultUrl: json.resultUrl,
    processingTime: json.processingTime ?? Date.now() - started
  };
}

async function saveResult(url, output = "sparkpix-output.png") {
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

export async function sparkpixHdUpscale(input = DEFAULT_IMAGE, options = {}) {
  const file = await inputToBuffer(input, options);

  const upload = await getUploadUrl(file);
  await putToSignedUrl(upload.uploadUrl, file);

  const processed = await processUpscale(upload.publicUrl, options);

  const output = {
    status: true,
    code: 200,
    service: "sparkpix-free-hd-upscale",
    flow: "upload-url -> put -> free-hd-upscale",
    input: {
      source: file.source,
      filename: file.filename,
      mime: file.mime,
      size: file.size
    },
    upload: {
      public_url: upload.publicUrl,
      key: upload.key || null,
      content_type: upload.contentType || file.mime
    },
    options: {
      quality: processed.quality,
      scale: processed.scale,
      face_enhance: processed.faceEnhance
    },
    result_url: processed.resultUrl,
    download_url: downloadUrl(processed.resultUrl),
    processing_time: processed.processingTime
  };

  if (options.save) {
    output.saved = await saveResult(
      processed.resultUrl,
      typeof options.save === "string"
        ? options.save
        : `sparkpix-${processed.quality.toLowerCase()}.png`
    );
  }

  return output;
}

export function sparkpixDownloadUrl(resultUrl) {
  return downloadUrl(resultUrl);
}

export default sparkpixHdUpscale;

function parseArgs(argv) {
  const input = argv[2] || process.env.IMAGE_URL || DEFAULT_IMAGE;
  const quality = argv[3] || process.env.QUALITY || "4k";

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
