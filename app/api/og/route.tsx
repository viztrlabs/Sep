import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = searchParams.get('title')?.trim() || 'VizTR Studio';
  const outcome =
    searchParams.get('outcome')?.trim() ||
    'Architectural Visualization & Spatial Computing for Luxury Developments';
  const category = searchParams.get('category')?.trim() || 'VizTR Spatial Intelligence';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#090d16',
          backgroundImage:
            'radial-gradient(circle at 82% 18%, rgba(99, 215, 232, 0.22), transparent 45%), radial-gradient(circle at 18% 85%, rgba(6, 182, 212, 0.14), transparent 45%)',
          padding: '64px 72px',
          color: '#f8fafc',
          fontFamily: 'sans-serif',
          border: '1px solid rgba(99, 215, 232, 0.18)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '999px',
                backgroundColor: '#63D7E8',
                boxShadow: '0 0 24px #63D7E8',
              }}
            />
            <span
              style={{
                fontSize: '24px',
                fontWeight: 700,
                letterSpacing: '0.18em',
                color: '#f8fafc',
                textTransform: 'uppercase',
              }}
            >
              VIZTR
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 18px',
              borderRadius: '999px',
              border: '1px solid rgba(99, 215, 232, 0.35)',
              backgroundColor: 'rgba(99, 215, 232, 0.08)',
              color: '#63D7E8',
              fontSize: '18px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {category}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '980px' }}>
          <div
            style={{
              fontSize: title.length > 42 ? '52px' : '64px',
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: '#ffffff',
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: '28px',
              lineHeight: 1.4,
              color: '#94a3b8',
              maxWidth: '900px',
            }}
          >
            {outcome}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            paddingTop: '28px',
            fontSize: '18px',
            color: '#64748b',
          }}
        >
          <span>Architectural Visualization · WebXR · Tabletop AR · VizSplat</span>
          <span style={{ color: '#63D7E8', fontWeight: 600 }}>viztr.com</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
