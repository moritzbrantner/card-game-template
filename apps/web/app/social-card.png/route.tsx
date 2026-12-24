import { ImageResponse } from 'next/og';

import { getPublicSiteConfig } from '@/src/site-config/service';

import { socialCardSize } from './size';

// A route named `*.png` instead of the `opengraph-image` file convention: a
// static export writes that convention without a file extension, and GitHub
// Pages then serves it as `application/octet-stream`.
export const dynamic = 'force-static';

const cards = [
  { color: '#0284c7', rotate: -14, symbol: '7' },
  { color: '#e11d48', rotate: 0, symbol: '+2' },
  { color: '#16a34a', rotate: 14, symbol: '4' },
];

export async function GET() {
  const siteConfig = await getPublicSiteConfig();

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'linear-gradient(135deg, #18181b 0%, #14352a 100%)',
        color: '#ffffff',
        padding: 72,
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
          width: 520,
        }}
      >
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05 }}>
          {siteConfig.siteName}
        </div>
        <div style={{ fontSize: 30, lineHeight: 1.4, color: '#d4d4d8' }}>
          {siteConfig.seo.defaultDescription}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {cards.map((card) => (
          <div
            key={card.symbol}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 180,
              height: 252,
              marginLeft: -20,
              borderRadius: 26,
              border: '10px solid #ffffff',
              background: card.color,
              fontSize: 92,
              fontWeight: 700,
              transform: `rotate(${card.rotate}deg)`,
            }}
          >
            {card.symbol}
          </div>
        ))}
      </div>
    </div>,
    socialCardSize,
  );
}
