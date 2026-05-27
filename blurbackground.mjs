import crypto from "node:crypto";

const API =
  "https://api.ezremove.ai/api/ez-remove/ai-enhance/create-job-v2";

const DEFAULT_IMAGE =
  "https://raw.githubusercontent.com/rhteaster-ui/Samph/refs/heads/main/e1d350e1-673b-46f4-9c68-f36ecc188e4c.jpeg";

function rid() {
  return `browser_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 13)}`;
}

async function ezupscale(imageUrl = DEFAULT_IMAGE, options = {}) {
  try {
    if (!/^https?:\/\//i.test(String(imageUrl))) {
      return {
        status: false,
        code: 400,
        creator: "rhmt",
        error: "Image URL tidak valid",
      };
    }

    const resolution =
      options.resolution ||
      options.target_resolution ||
      "16K";

    const model =
      options.model ||
      "upscale_fast";

    const form = new FormData();

    form.append(
      "original_image_url",
      String(imageUrl)
    );

    form.append(
      "model",
      model
    );

    form.append(
      "params",
      JSON.stringify({
        target_resolution: resolution,
      })
    );

    const res = await fetch(API, {
      method: "POST",
      headers: {
        accept:
          "application/json, text/plain, */*",
        "product-serial":
          options.productSerial || rid(),
        origin: "https://ezremove.ai",
        referer: "https://ezremove.ai/",
        "user-agent":
          "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36",
      },
      body: form,
    });

    const text = await res.text();

    let json;

    try {
      json = JSON.parse(text);
    } catch {
      return {
        status: false,
        code: res.status,
        creator: "rhmt",
        error: "Response bukan JSON",
        raw: text.slice(0, 1000),
      };
    }

    if (json?.code !== 100000) {
      return {
        status: false,
        code: res.status,
        creator: "rhmt",
        error:
          json?.message ||
          json?.msg ||
          "Gagal upscale image",
        raw: json,
      };
    }

    return {
      status: true,
      code: 200,
      creator: "rhmt",
      input: imageUrl,
      model,
      resolution,
      jobId:
        json?.result?.job_id || null,
      imageUrl:
        json?.result?.image_url || null,
      result:
        json?.result || null,
    };
  } catch (err) {
    return {
      status: false,
      code: 500,
      creator: "rhmt",
      error:
        err.message ||
        "Terjadi kesalahan",
    };
  }
}

export default ezupscale;
export { ezupscale };

if (
  process.argv[1] &&
  import.meta.url ===
    `file://${process.argv[1]}`
) {
  const args = process.argv.slice(2);

  const imageUrl =
    args[0] || DEFAULT_IMAGE;

  const resolution =
    args[1] || "16K";

  const result = await ezupscale(
    imageUrl,
    {
      resolution,
    }
  );

  console.log(
    JSON.stringify(result, null, 2)
  );
}