import { ExternalLink, Play, Layers } from 'lucide-react'

async function obtenerPostsInstagram() {
  const feedUrl = process.env.BEHOLD_FEED_URL
  if (!feedUrl) return []

  try {
    const res = await fetch(feedUrl, {
      next: { revalidate: 3600 }, // 1 request por hora desde servidor (~720/mes gratis)
    })
    if (!res.ok) return []

    const data = await res.json()
    const lista = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : []

    return lista.slice(0, 6).map((post) => ({
      id: post.id,
      permalink: post.permalink || 'https://www.instagram.com/sanitas_sanitatum/',
      mediaType: post.mediaType || 'IMAGE',
      imageUrl:
        post.sizes?.medium?.mediaUrl ||
        post.sizes?.small?.mediaUrl ||
        post.thumbnailUrl ||
        post.mediaUrl ||
        null,
      caption: post.prunedCaption || post.caption || '',
      timestamp: post.timestamp || null,
    }))
  } catch {
    return []
  }
}

export default async function InstagramFeed() {
  const posts = await obtenerPostsInstagram()

  return (
    <div>
      {posts.length > 0 ? (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem',
          }}
        >
          {posts.map((post) => (
            <a
              key={post.id}
              href={post.permalink}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: '#252525',
                border: '1px solid rgba(205, 164, 52, 0.25)',
                borderRadius: '6px',
                overflow: 'hidden',
                textDecoration: 'none',
                color: '#F5F5F5',
              }}
            >
              <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', backgroundColor: '#161616', overflow: 'hidden' }}>
                {post.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.imageUrl}
                    alt={post.caption ? post.caption.slice(0, 100) : 'Publicación de Logia Sanitas en Instagram'}
                    loading="lazy"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                )}
                {post.mediaType === 'VIDEO' && (
                  <span style={estiloBadgeMedia} aria-label="Video">
                    <Play size={13} fill="#CDA434" color="#CDA434" />
                  </span>
                )}
                {post.mediaType === 'CAROUSEL_ALBUM' && (
                  <span style={estiloBadgeMedia} aria-label="Álbum">
                    <Layers size={13} color="#CDA434" />
                  </span>
                )}
              </div>

              <div style={{ padding: '0.9rem 1rem', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px' }}>
                <p
                  style={{
                    fontSize: '12px',
                    color: '#d5d2c8',
                    lineHeight: '1.55',
                    margin: 0,
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    fontFamily: 'var(--font-lora), Georgia, serif',
                  }}
                >
                  {post.caption || 'Ver publicación en Instagram'}
                </p>
                <span style={{ fontSize: '11px', color: '#CDA434', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Ver en Instagram <ExternalLink size={11} />
                </span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div
          style={{
            backgroundColor: '#252525',
            border: '1px solid rgba(205, 164, 52, 0.35)',
            borderRadius: '6px',
            padding: '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1.5rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ flex: '1 1 280px' }}>
            <p style={{ fontSize: '16px', fontWeight: '600', color: '#F5F5F5', margin: '0 0 6px' }}>
              Seguí la vida del Taller en Instagram
            </p>
            <p style={{ fontSize: '13px', color: '#c8c5b8', margin: 0, lineHeight: '1.6', fontFamily: 'var(--font-lora), Georgia, serif' }}>
              Compartimos reflexiones sobre salud, ética y fraternidad, además de las novedades de nuestras tenidas blancas y actividades abiertas en Rosario.
            </p>
          </div>
          <a
            href="https://www.instagram.com/sanitas_sanitatum/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              backgroundColor: '#CDA434',
              color: '#1C1C1C',
              padding: '10px 20px',
              borderRadius: '4px',
              fontSize: '13px',
              fontWeight: '600',
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
            }}
          >
            @sanitas_sanitatum <ExternalLink size={14} />
          </a>
        </div>
      )}

      {posts.length > 0 && (
        <div style={{ textAlign: 'center' }}>
          <a
            href="https://www.instagram.com/sanitas_sanitatum/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'transparent',
              color: '#CDA434',
              border: '1px solid #CDA434',
              padding: '10px 22px',
              borderRadius: '4px',
              fontSize: '13px',
              fontWeight: '600',
              textDecoration: 'none',
            }}
          >
            Ver más publicaciones en @sanitas_sanitatum <ExternalLink size={14} />
          </a>
        </div>
      )}
    </div>
  )
}

const estiloBadgeMedia = {
  position: 'absolute',
  top: '10px',
  right: '10px',
  backgroundColor: 'rgba(28, 28, 28, 0.8)',
  borderRadius: '50%',
  width: '28px',
  height: '28px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}
