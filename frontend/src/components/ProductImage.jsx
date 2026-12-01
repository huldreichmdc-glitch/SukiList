import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import api from "../services/api";

const cache = new Map();

function initialUrl(src) {
  if (!src) return null;
  if (src.startsWith("data:")) return src;
  return cache.get(src) || null;
}

export default function ProductImage({ src, size = 44 }) {
  const [url, setUrl] = useState(() => initialUrl(src));

  useEffect(() => {
    if (!src) {
      setUrl(null);
      return undefined;
    }
    if (src.startsWith("data:")) {
      setUrl(src);
      return undefined;
    }
    if (cache.has(src)) {
      setUrl(cache.get(src));
      return undefined;
    }

    let cancelled = false;
    api
      .get(src.replace(/^\/api/, ""), { responseType: "blob" })
      .then((res) => {
        const objectUrl = URL.createObjectURL(res.data);
        cache.set(src, objectUrl);
        if (!cancelled) setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [src]);

  if (!url) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-lg bg-[#f3efe4] text-gray-400"
      >
        <Package size={size * 0.5} />
      </div>
    );
  }

  return (
    <img
      src={url}
      alt=""
      style={{ width: size, height: size }}
      className="rounded-lg border border-[#e8e2d2] object-cover"
    />
  );
}
