'use client'

import { Play } from 'lucide-react'
import { useState } from 'react'
import { JsonLd } from './guide'
import { base } from './site'

const poster = '/yt-walkthrough-poster.webp'
const video = {
  '@type': 'VideoObject',
  name: 'Check vendor W-9 readiness and 1099 blockers in your browser',
  description:
    'A 38-second walkthrough showing how W9Ready flags missing W-9 forms, invalid TIN entries, and possible duplicate vendors locally in your browser.',
  thumbnailUrl: base + poster,
  uploadDate: '2026-12-27',
  duration: 'PT38S',
  embedUrl: 'https://www.youtube-nocookie.com/embed/1QLUVn5-oHw',
}

export default function Walkthrough() {
  const [playing, setPlaying] = useState(false)
  return (
    <section className="walkthrough">
      <div>
        <h2>{video.name}</h2>
        <p>{video.description}</p>
      </div>
      {playing ? (
        <iframe
          className="walkthrough-player"
          src={video.embedUrl + '?autoplay=1&rel=0'}
          title={video.name}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button
          className="walkthrough-player"
          type="button"
          aria-label={'Play ' + video.name}
          onClick={() => setPlaying(true)}
        >
          <img src={poster} alt="" width={540} height={960} loading="lazy" />
          <Play aria-hidden="true" fill="currentColor" />
        </button>
      )}
      <JsonLd data={video} />
    </section>
  )
}
