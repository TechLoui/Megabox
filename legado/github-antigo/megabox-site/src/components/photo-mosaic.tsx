import Image from "next/image";

type PhotoItem = {
  src: string;
  alt: string;
  label?: string;
};

export function PhotoMosaic({
  items,
  className = "",
}: {
  items: PhotoItem[];
  className?: string;
}) {
  const [a, b, c] = items;

  return (
    <div className={`grid gap-3 sm:gap-4 lg:grid-cols-2 ${className}`}>
      {a ? (
        <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
          <div className="relative h-[220px] w-full sm:h-[260px] md:h-[320px] lg:h-[420px]">
            <Image src={a.src} alt={a.alt} fill sizes="(max-width: 1024px) 100vw, 520px" className="object-cover" />
          </div>
          {a.label ? (
            <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/50 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
              {a.label}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-3 sm:gap-4">
        {b ? (
          <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
            <div className="relative h-[170px] w-full sm:h-[180px] md:h-[200px] lg:h-[200px]">
              <Image src={b.src} alt={b.alt} fill sizes="(max-width: 1024px) 100vw, 420px" className="object-cover" />
            </div>
            {b.label ? (
              <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/50 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                {b.label}
              </div>
            ) : null}
          </div>
        ) : null}

        {c ? (
          <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/70 shadow-xl shadow-[#2f173f]/10">
            <div className="relative h-[170px] w-full sm:h-[180px] md:h-[200px] lg:h-[200px]">
              <Image src={c.src} alt={c.alt} fill sizes="(max-width: 1024px) 100vw, 420px" className="object-cover" />
            </div>
            {c.label ? (
              <div className="absolute bottom-4 left-4 max-w-[calc(100%-2rem)] rounded-full bg-black/50 px-4 py-2 text-center text-[9px] font-semibold uppercase leading-tight tracking-[0.2em] text-white backdrop-blur sm:text-[10px] sm:tracking-[0.25em]">
                {c.label}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
