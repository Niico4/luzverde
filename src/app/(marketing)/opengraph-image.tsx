import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';

export const alt = 'LuzVerde — Ten claro lo que viene.';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

export default async function OpenGraphImage() {
  const wordmark = await readFile(
    join(process.cwd(), 'public/brand/luzverde-wordmark-carbon.svg'),
  );

  const wordmarkSrc = `data:image/svg+xml;base64,${wordmark.toString('base64')}`;

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: '56px 64px',
        backgroundColor: '#eff4f2',
        color: '#131c18',
      }}
    >
      {/* Brand */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/** biome-ignore lint/performance/noImgElement: Render svg */}
        <img
          src={wordmarkSrc}
          alt="LuzVerde"
          width={220}
          height={48}
          style={{
            objectFit: 'contain',
            objectPosition: 'left',
          }}
        />

        <div
          style={{
            display: 'flex',
            gap: 10,
          }}
        >
          {['#08785d', '#acd1c4', '#d6e7df'].map((color) => (
            <div
              key={color}
              style={{
                width: 18,
                height: 18,
                borderRadius: '50%',
                backgroundColor: color,
              }}
            />
          ))}
        </div>
      </div>

      {/* Message */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <span
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: -5,
            lineHeight: 1.05,
          }}
        >
          Ten claro
        </span>

        <span
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: -5,
            lineHeight: 1.05,
            color: '#08785d',
          }}
        >
          lo que viene.
        </span>

        <span
          style={{
            marginTop: 28,
            fontSize: 28,
            color: '#69736f',
            letterSpacing: -0.5,
          }}
        >
          Tu organizador de compromisos financieros.
        </span>
      </div>

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '1px solid #cddbd4',
          paddingTop: 24,
          fontSize: 20,
        }}
      ></div>
    </div>,
    size,
  );
}
