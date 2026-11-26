import React from 'react';
import { getBookIcon, resolveCoverStyle } from '../utils/coverThemes';

export default function BookCoverArt({
  book,
  coverOverride = null,
  size = 'shelf', // 'shelf' | 'preview' | 'reader'
}) {
  const cover = coverOverride || book?.cover || {};
  const { spine, accent, textColor, bgGradient } = resolveCoverStyle(cover);
  const Icon = getBookIcon(cover.icon || book?.icon);
  const layout = cover.layoutStyle || 'klasik-emas';
  const title = cover.title || book?.title || 'Unit Kokurikulum';
  const subtitle = cover.subtitle || 'Buku Pelaporan Kokurikulum Digital';
  const schoolName = cover.schoolName || 'SABK SMA AL-HASANAH';
  const year = cover.year || '2026';
  const category = cover.category || book?.category || '';
  const code = cover.code || book?.code || '';
  const moto = cover.motoUnit ?? book?.motoUnit ?? '';
  const bgImg = cover.backgroundImage || '';

  const isShelf = size === 'shelf';
  const isReader = size === 'reader';

  return (
    <div
      className={`relative select-none overflow-hidden ${
        isShelf
          ? 'w-full aspect-[3/4.15] rounded-r-md rounded-l-[3px] shadow-xl'
          : isReader
          ? 'w-full h-full min-h-[640px] rounded-md shadow-inner'
          : 'w-full aspect-[3/4.15] rounded-r-lg rounded-l-[4px] shadow-2xl'
      }`}
      style={{
        background: bgGradient,
        color: textColor,
      }}
    >
      {/* Background image if configured */}
      {bgImg && (
        <>
          <img
            src={bgImg}
            alt="Latar Kulit"
            className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-luminosity"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${spine}cc 0%, ${spine}99 45%, ${spine}ee 100%)`,
            }}
          />
        </>
      )}

      {/* Subtle fabric/leather grain texture */}
      <div
        className="absolute inset-0 opacity-[0.07] pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.6) 0.5px, transparent 0.5px)',
          backgroundSize: '8px 8px',
        }}
      />

      {/* Left Book Spine Shadow */}
      <div
        className={`absolute inset-y-0 left-0 book-spine-shadow pointer-events-none z-10 ${
          isShelf ? 'w-4' : 'w-6'
        }`}
      />
      {/* Spine crease line */}
      <div
        className={`absolute inset-y-0 z-10 border-r border-black/25 pointer-events-none ${
          isShelf ? 'left-3' : 'left-5'
        }`}
      />

      {/* Right page thickness strip for shelf/preview */}
      {!isReader && (
        <div className="absolute inset-y-[3px] right-0 w-[5px] book-page-edges z-10 opacity-90 border-l border-stone-400/40" />
      )}

      {/* Layout Decorations */}
      {layout === 'klasik-emas' && (
        <div
          className={`absolute inset-0 pointer-events-none z-10 ${
            isShelf ? 'm-2.5 ml-4' : 'm-4 ml-7'
          }`}
          style={{
            border: `1.5px solid ${accent}99`,
          }}
        >
          <div
            className="absolute inset-[3px]"
            style={{ border: `1px solid ${accent}44` }}
          />
        </div>
      )}

      {layout === 'kulit-keras' && (
        <>
          <div
            className="absolute top-0 inset-x-0 h-2.5 z-10"
            style={{ backgroundColor: accent }}
          />
          <div
            className="absolute bottom-0 inset-x-0 h-3 z-10"
            style={{ backgroundColor: accent }}
          />
          <div
            className={`absolute inset-x-0 h-[1px] z-10 ${
              isShelf ? 'top-11' : 'top-16'
            }`}
            style={{ backgroundColor: `${accent}88` }}
          />
        </>
      )}

      {layout === 'moden-editorial' && (
        <div
          className={`absolute inset-y-0 z-10 ${
            isShelf ? 'left-3 w-1.5' : 'left-5 w-2.5'
          }`}
          style={{ backgroundColor: accent }}
        />
      )}

      {layout === 'minimalis' && (
        <div
          className={`absolute inset-0 z-10 pointer-events-none ${
            isShelf ? 'm-3 ml-5' : 'm-5 ml-8'
          }`}
          style={{ borderLeft: `2px solid ${accent}` }}
        />
      )}

      {/* Content Layer */}
      <div
        className={`relative z-20 h-full flex flex-col justify-between ${
          isShelf
            ? 'p-4 pl-6 pr-3.5'
            : isReader
            ? 'p-10 pl-14 pr-10'
            : 'p-6 pl-9 pr-5'
        }`}
      >
        {/* Top School & Category Band */}
        <div className={layout === 'moden-editorial' ? 'text-left' : 'text-center'}>
          <div
            className={`font-bold tracking-[0.16em] uppercase ${
              isShelf ? 'text-[8px]' : isReader ? 'text-xs' : 'text-[10px]'
            }`}
            style={{ color: accent }}
          >
            {schoolName}
          </div>
          <div
            className={`mt-1 inline-block rounded-full px-2 py-0.5 font-semibold tracking-wider uppercase ${
              isShelf ? 'text-[7px]' : isReader ? 'text-[11px] px-3 py-1' : 'text-[9px]'
            }`}
            style={{
              backgroundColor: `${accent}24`,
              color: textColor,
              border: `1px solid ${accent}66`,
            }}
          >
            {category}
          </div>
        </div>

        {/* Center Emblem & Title */}
        <div
          className={`flex flex-col ${
            layout === 'moden-editorial' ? 'items-start text-left' : 'items-center text-center'
          } my-auto py-2`}
        >
          <div
            className={`flex items-center justify-center rounded-full shadow-md ${
              isShelf
                ? 'w-9 h-9 mb-2'
                : isReader
                ? 'w-20 h-20 mb-5'
                : 'w-12 h-12 mb-3'
            }`}
            style={{
              backgroundColor: `${accent}22`,
              border: `1.5px solid ${accent}`,
              color: accent,
            }}
          >
            <Icon className={isShelf ? 'w-4 h-4' : isReader ? 'w-9 h-9' : 'w-6 h-6'} />
          </div>

          <h3
            className={`font-display-book font-bold leading-tight tracking-tight ${
              isShelf
                ? 'text-[14px] line-clamp-3'
                : isReader
                ? 'text-3xl max-w-md'
                : 'text-xl line-clamp-3'
            }`}
          >
            {title}
          </h3>

          <p
            className={`mt-1.5 opacity-85 ${
              isShelf
                ? 'text-[8.5px] line-clamp-2'
                : isReader
                ? 'text-sm max-w-sm mt-2'
                : 'text-[11px] line-clamp-2'
            }`}
          >
            {subtitle}
          </p>

          {moto && !isShelf && (
            <div
              className={`mt-3 italic border-y py-1.5 px-3 ${
                isReader ? 'text-sm max-w-md' : 'text-[10px]'
              }`}
              style={{ borderColor: `${accent}55`, color: accent }}
            >
              “{moto}”
            </div>
          )}
        </div>

        {/* Bottom Metadata Strip */}
        <div
          className={`flex items-center justify-between border-t pt-2 ${
            isShelf ? 'text-[8.5px]' : isReader ? 'text-xs pt-3' : 'text-[10px]'
          }`}
          style={{ borderColor: `${accent}44` }}
        >
          <span
            className="font-extrabold tracking-widest px-1.5 py-0.5 rounded"
            style={{ backgroundColor: accent, color: '#111827' }}
          >
            {code}
          </span>
          <span className="font-semibold tracking-wider opacity-90">
            SESI {year}
          </span>
        </div>
      </div>
    </div>
  );
}
