// Project data lifted from the live index.html (PROJECTS), plus what the redesign needs:
// a cluster, input/theme tags (the graph edges are derived from shared tags), and a short muted second line.
// Order here = tab order = reading order.

export const CLUSTERS = [
  { id: 'input',    title: 'Input beyond hands', blurb: 'Gaze, voice, hands and body as ways to play.' },
  { id: 'literacy', title: 'Media literacy',     blurb: 'Games about telling real from fake.' },
  { id: 'desktop',  title: 'Desktop games',      blurb: 'Unity games for Windows.' }
];

export const TAGS = {
  gaze: 'Eye gaze', voice: 'Voice', hands: 'Hands', body: 'Body',
  literacy: 'Media literacy', desktop: 'Desktop'
};

const A = '../../assets/'; // prototypes/<name>/ -> repo assets

export const PROJECTS = [
  { id: 'glide', cluster: 'input', tags: ['body'], title: 'Spectral Glide', kicker: 'Xmas Game Jam 2025',
    sub: 'Steer with your body. No controllers.', img: A + 'glide.jpg',
    alt: 'Screenshot of the snowboarding game Spectral Glide.',
    desc: 'Short snowboard immersive hands-free experience developed for a 3-day Game Jam. You steer only by leaning your body right, left, forward or backwards. No controllers needed.',
    meta: [['Platform', 'Meta Quest · Android'], ['Goal', 'Reach the finish line between the flags']], controls: ['Body leaning', 'No controllers'],
    link: 'https://adrianleon51.itch.io/spectralglide', linkLabel: 'Play on itch.io' },

  { id: 'mudartti', cluster: 'input', tags: ['body', 'hands'], title: 'Mudartti', kicker: 'Game Jam 4 Health 2026',
    sub: 'Carry the kittens. Keep your posture.', img: A + 'mudartti.jpg',
    alt: 'Intro art from the game: a boy carries a basket of kittens across a fallen log in a moonlit forest.',
    desc: 'A body-controlled game for healthy posture, built in three days at Unicorn Factory Lisboa. A webcam tracks your pose while your character carries a basket of kittens along a forest path, with a calibration scene, a hand-cursor interface, and crouch and slouch detection for ergonomics.',
    meta: [['Platform', 'Desktop · Unity'], ['Input', 'Webcam pose tracking'], ['Event', 'Game Jam 4 Health · Unicorn Factory Lisboa']], controls: ['Body posture', 'Webcam', 'Hand cursor'],
    link: 'https://github.com/AdrianLeon51/Mudartti_v2', linkLabel: 'GitHub repo' },

  { id: 'supra', cluster: 'input', tags: ['hands', 'voice'], title: 'Supra', kicker: 'XRCC hackathon · 2nd place',
    sub: 'Design garments with your hands and voice.', img: A + 'supra.jpg',
    alt: 'Screenshot of Supra, a mixed reality garment customization tool.',
    desc: 'An immersive tool for fashion designers to customize garments through hand gestures and voice instructions.',
    meta: [['Platform', 'Mixed reality'], ['Award', 'XRCC 2nd place']], controls: ['Hand gestures', 'Voice instructions'],
    video: 'vIm7_19qajk', link: null },

  { id: 'mirror', cluster: 'input', tags: ['gaze', 'hands'], title: 'Mirror Me', kicker: 'EmpowerXR Hackathon',
    sub: 'Controls that adapt to you.', img: A + 'mirror-me.svg',
    alt: 'Concept illustration: a person on the left and their avatar reflected in a large mirror, joined by a dotted gaze line.',
    desc: 'A concept pairing personalized XR controls with representative avatars for more inclusive immersive experiences, prototyped during a three-day accessibility hackathon. Implemented gaze and hand-pointing calibration that adapts input modes to each user.',
    meta: [['Platform', 'XR · Unity'], ['Event', 'EmpowerXR Accessibility Hackathon']], controls: ['Eye gaze', 'Hand pointing'],
    link: 'https://www.instagram.com/p/DZnQ2IUiDXU/', linkLabel: 'Event post' },

  { id: 'contextar', cluster: 'input', tags: ['gaze', 'voice'], title: 'ContextAR – Muse', kicker: 'XRCC Online Hackathon',
    sub: 'A museum guide that knows when to stay quiet.', img: A + 'contextar.jpg',
    alt: 'Screenshot of the museum guide showing The Card Players by Paul Cézanne with a small information card.',
    desc: 'An AI-powered XR museum companion that adapts to your attention and surroundings. It senses what you look at, how engaged you are and how crowded or noisy the room is, then decides when to stay silent, show a glance card or start a full voice conversation, using GPT-4o with retrieval over exhibit content.',
    meta: [['Platform', 'Meta Quest · Unity 6'], ['AI', 'GPT-4o · RAG · FastAPI'], ['Event', 'XRCC Online Hackathon']], controls: ['Eye gaze', 'Voice'],
    video: 'uVUPJRyVCUM', link: 'https://github.com/R-Irfan/ContextAR', linkLabel: 'GitHub repo' },

  { id: 'shooter', cluster: 'input', tags: ['gaze', 'voice'], title: 'Hands-Free Shooting XR Game', kicker: 'Meta Quest · Research prototype',
    sub: 'No hands needed.', img: A + 'shooter.jpg',
    alt: 'Screenshot of the hands-free shooting game.',
    desc: 'Shooting game fully hands-free. Eye gaze points at targets and drives the weapons menu; facial gestures and voice commands fire, each matched to a different type of creature.',
    meta: [['Platform', 'Meta Quest'], ['Space', 'Room-scale or seated']], controls: ['Eye gaze', 'Head tracking', 'Facial gestures', 'Voice'],
    video: 'GINM54HA5ZE', link: 'https://github.com/AdrianLeon51/XR_HandsFree', linkLabel: 'GitHub repo' },

  { id: 'itiky', cluster: 'literacy', tags: ['literacy'], title: 'I Thought I Knew You', kicker: 'UNESCO Youth Hackathon 2026 · Winner',
    sub: 'Stop. Investigate. Find. Trace.', img: A + 'itiky.jpg',
    alt: 'Illustration from the game: a student seen from behind looks at five classmates chatting and smiling in a school corridor.',
    desc: 'A class-chat game about deepfakes, rumours and the friend you’d rather believe. Over four evenings you investigate videos, photos, accounts and voice messages, practising the SIFT habit (Stop, Investigate the source, Find better coverage, Trace the original) before you react. Winner team among 2k participants.',
    meta: [['Platform', 'Web (browser)'], ['Award', 'UNESCO Youth Hackathon 2026'], ['Topic', 'Media and information literacy']], controls: ['Mouse', 'Touch'],
    link: 'https://www.itiky.eu', linkLabel: 'Play the game' },

  { id: 'greytown', cluster: 'literacy', tags: ['literacy'], title: 'Greytown', kicker: 'TDL26 Game Jam',
    sub: 'Expose the lies, bring back the color.', img: A + 'greytown.jpg',
    alt: 'Title screen of the game: an isometric seaside town with orange and blue roofs, under the words Grey Town.',
    desc: 'A 2.5D isometric spy game about media literacy, set in Cascais. Minister Vex spreads lies about a shark, and you follow them back to him with a magnifier and a phone. Each fake you expose brings a color back to the town.',
    meta: [['Platform', 'Web (browser) · Godot 4'], ['Role', 'Developer · Game design · Story'], ['Team', 'Llama Chasers'], ['Event', 'Truth, Lies & Democracy 2026']], controls: ['Keyboard', 'Mouse'],
    link: 'https://caleon.itch.io/greytown', linkLabel: 'Play on itch.io' },

  { id: 'webvoid', cluster: 'desktop', tags: ['desktop'], title: 'WebVoid', kicker: 'Desktop · Unity',
    sub: 'Swing through the night as a spider.', img: A + 'webvoid.jpg',
    alt: 'Screenshot of the game WebVoid: a low-poly night cemetery.',
    desc: 'Play as a spider: crawl along surfaces and shoot webs to swing through a low-poly night cemetery towards a glowing portal.',
    meta: [['Platform', 'Windows'], ['Engine', 'Unity']], controls: ['Mouse', 'Keyboard'],
    link: null },

  { id: 'cuffler', cluster: 'desktop', tags: ['desktop'], title: 'The Cuffler', kicker: 'Global Game Jam 2026',
    sub: 'A shell game with an abnormal twist.', img: A + 'cuffler.jpg',
    alt: 'Screenshot of the game The Cuffler.',
    desc: 'A fun Shell Game with an abnormal twist. A group effort developed during the 2-day Global Game Jam.',
    meta: [['Theme', 'Mask'], ['Site', 'Laboratório de Jogos – Técnico'], ['Tools', 'Unity · MS Windows']], controls: ['Mouse'],
    link: 'https://globalgamejam.org/games/2026/asdf-4', linkLabel: 'Game page' }
];

export const byId = Object.fromEntries(PROJECTS.map(p => [p.id, p]));

// Edges: every pair of projects that share a tag becomes one connection carrying the shared tags.
// This is also the text alternative to the drawn light lines (see "Connected to" in the UI).
export const EDGES = (() => {
  const map = new Map();
  PROJECTS.forEach((a, i) => PROJECTS.slice(i + 1).forEach(b => {
    const shared = a.tags.filter(t => b.tags.includes(t));
    if (shared.length) map.set(a.id + '|' + b.id, { a: a.id, b: b.id, tags: shared });
  }));
  return [...map.values()];
})();

export function related(id) {
  return EDGES.filter(e => e.a === id || e.b === id)
    .map(e => ({ id: e.a === id ? e.b : e.a, tags: e.tags }));
}
