"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

const LABEL = { lo: "ລາວ", th: "ไทย", en: "EN" } as const;

export function LangSwitcher({ lang, action }: { lang: string; action: (fd: FormData) => Promise<void> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex overflow-hidden rounded-lg border border-white/30 text-xs">
      {(Object.keys(LABEL) as (keyof typeof LABEL)[]).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const fd = new FormData();
              fd.set("lang", l);
              await action(fd);
              router.refresh();
            })
          }
          className={`px-2 py-1 ${l === lang ? "bg-white font-bold text-blue-700" : "text-white hover:bg-white/10"}`}
        >
          {LABEL[l]}
        </button>
      ))}
    </div>
  );
}
