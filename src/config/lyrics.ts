/**
 * Lyrics for "fall for you" — hei, wishuweree.
 * Timestamps are song time in seconds. The lyrics start at "you start to chase for me" (the intro lines are
 * left out on purpose). Lines up to 0:27 were read from the reference recording; the rest are estimated from
 * the song's loudness structure, so nudge any `start`/`end` here if a line feels early or late.
 */
export interface LyricLine {
  start: number
  end: number
  text: string
}

export const track = {
  title: 'fall for you',
  artist: 'hei, wishuweree',
  cover: '/img/fall-for-you.jpg',
  duration: 150.3,
  /** song time where playback begins on entry, so the first lyric lands just as the page opens */
  startAt: 8.6,
  /** Sources tried in order. `offset` = song time (s) at audio position 0. */
  sources: [
    { src: '/audio/fall-for-you.mp3', offset: 0, clip: false },
    { src: '/audio/fall-for-you-reference-clip.mp3', offset: 4, clip: true },
  ],
}

export const lyrics: LyricLine[] = [
  { start: 11.0, end: 15.0, text: "you start to chase for me" },
  { start: 15.0, end: 18.0, text: "girl, talk to me, i'm falling in love" },
  { start: 18.0, end: 20.6, text: "baby, fall asleep, i'll have you in my arms" },
  { start: 20.6, end: 24.0, text: "girl, talk to me, baby talk to me" },
  { start: 24.0, end: 27.6, text: "girl, talk to me, baby talk to me" },
  { start: 27.8, end: 30.5, text: "girl, talk to me" },
  { start: 30.5, end: 34.5, text: "i only hear your voice and it's guidin' me" },
  { start: 34.5, end: 38.0, text: "it's paradise as far as i can see" },
  { start: 38.0, end: 41.5, text: "baby, sing to me, your favorite songs" },
  { start: 41.5, end: 45.0, text: "helpin' me goin' through hell" },
  { start: 45.0, end: 48.5, text: "i won't let it end with you just wishin' me well" },
  { start: 48.5, end: 52.0, text: "you saw it in my eyes, the very moment i fell" },
  { start: 52.0, end: 55.2, text: "too many secrets we both cannot tell" },
  { start: 55.3, end: 56.8, text: "you're calling me" },
  { start: 56.8, end: 58.0, text: "girl, watch my face" },
  { start: 58.0, end: 59.3, text: "walk flawlessly" },
  { start: 59.3, end: 63.3, text: "you start to chase for me" },
  { start: 63.3, end: 66.3, text: "girl, talk to me, i'm falling in love" },
  { start: 66.3, end: 68.9, text: "baby, fall asleep, i'll have you in my arms" },
  { start: 68.9, end: 72.3, text: "girl, talk to me, baby talk to me" },
  { start: 72.3, end: 76.3, text: "girl, talk to me, baby talk to me" },
  { start: 76.5, end: 81.0, text: "obsessed with you, look my way" },
  { start: 81.0, end: 85.5, text: "come with me, baby, ride my wave" },
  { start: 85.5, end: 90.0, text: "i'm obsessed with you, but i'm far away" },
  { start: 90.0, end: 95.5, text: "i'll be your home, baby, you can choose to stay" },
  { start: 100.0, end: 104.0, text: "you're calling me" },
  { start: 104.0, end: 108.0, text: "girl, watch my face" },
  { start: 108.0, end: 112.5, text: "walk flawlessly" },
  { start: 117.0, end: 121.0, text: "you start to chase for me" },
  { start: 121.0, end: 124.0, text: "girl, talk to me, i'm falling in love" },
  { start: 124.0, end: 127.0, text: "baby, fall asleep, i'll have you in my arms" },
  { start: 127.0, end: 131.0, text: "girl, talk to me, baby talk to me" },
  { start: 131.0, end: 142.0, text: "girl, talk to me, baby talk to me" },
]
