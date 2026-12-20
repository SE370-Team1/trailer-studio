// What a genre means for a trailer: letters, colour, picture, music and the kind of shots it needs.
// sfx: sounds of the orchestra kit. Ones that hold a minor chord (braam-grief, rise-grief, stabs, hit-final) stay out of
// the warm, major-key genres. Everything here is a default. Any value written in trailer.yaml wins.
const G = (label, o) => ({ label, letterbox: null, battle: false, bpm: 84, key: 'Dm', story: false, ...o })
export const GENRES = {
  rpg: G('Nhập vai / phiêu lưu', {
    display: 'Cinzel', font: 'Philosopher', alts: ['Cinzel Decorative', 'Metamorphous', 'Grenze Gotisch', 'Almendra', 'IM Fell English SC', 'Uncial Antiqua', 'Yeseva One'],
    color: '#e0b25a', look: 'epic', letterbox: 2.39, mood: 'lament', bpm: 76, story: true,
    sfx: { hit: 'impact-grand', title: 'braam-grief', rise: 'rise-grief', move: 'whoosh-air', accent: 'impact-deep' },
    shots: { hook: ['close-up: the hero, one small human moment', 'what they lost, seen from far away'], story: ['the world before', 'the thing that breaks it', 'the hero decides'], feature: ['wide: the place', 'the move in use', 'close: the result'], climax: ['boss reveal, low angle', 'hero runs in', 'clash', 'reaction, close', 'biggest hit'] },
    text: { hook: 'THEY TOOK EVERYTHING', story: 'ONE OATH REMAINED', climax: 'RISE' } }),
  horror: G('Kinh dị', {
    display: 'New Rocker', font: 'Special Elite', alts: ['Creepster', 'Nosifer', 'Eater', 'Rubik Wet Paint', 'Rubik Glitch', 'Pirata One', 'IM Fell English SC'],
    color: '#c8321f', look: 'dread', letterbox: 2.39, mood: 'dread', bpm: 60, story: true,
    sfx: { hit: 'stab-horror', title: 'braam-dark', rise: 'rise-metal', move: 'whoosh-heavy', accent: 'impact-deep', bed: 'drone-dread' },
    shots: { hook: ['empty corridor, nothing moves', 'a sound, the camera turns'], story: ['a note, a door, a name', 'the light goes out'], feature: ['player hides', 'the thing walks past', 'close: an eye'], climax: ['it sees you', 'run', 'door will not open', 'its face'] },
    text: { hook: 'DO NOT ANSWER IT', story: 'IT KNOWS YOUR NAME', climax: 'RUN' } }),
  battlegrounds: G('Đối kháng / anime', {
    display: 'Bangers', font: 'Barlow Condensed', alts: ['Dela Gothic One', 'Reggae One', 'Shojumaru', 'Anton', 'Kaushan Script', 'Permanent Marker', 'Teko'],
    color: '#ff5a1f', look: 'anime', mood: 'lament', battle: true, bpm: 132,
    sfx: { hit: 'impact-grand', title: 'impact-metal', rise: 'rise-drums', move: 'whoosh-blade', accent: 'stab-brass' },
    shots: { hook: ['two fighters, still', 'first strike lands'], story: ['the rivalry, one look'], feature: ['character pose', 'signature move', 'the finisher'], climax: ['both charge', 'exchange', 'exchange, faster', 'clash', 'last hit in slow motion'] },
    text: { hook: 'ONLY ONE STANDS', story: 'OLD RIVALS', climax: 'NO MERCY' } }),
  shooter: G('Bắn súng', {
    display: 'Black Ops One', font: 'Saira Condensed', alts: ['Teko', 'Saira Stencil One', 'Russo One', 'Big Shoulders Display', 'Chakra Petch', 'Bebas Neue'],
    color: '#f0a92e', look: 'tactical', mood: 'lament', battle: true, bpm: 112,
    sfx: { hit: 'impact-metal', title: 'stab-brass', rise: 'rise-drums', move: 'whoosh-blade', accent: 'impact-wood' },
    shots: { hook: ['hands load the weapon', 'first shot'], story: ['the squad, the map'], feature: ['weapon in use', 'map from above', 'team play'], climax: ['last circle', 'flank', 'duel', 'final kill'] },
    text: { hook: 'LAST SQUAD IN', story: 'HOLD THE LINE', climax: 'NO RESPAWN' } }),
  scifi: G('Khoa học viễn tưởng', {
    display: 'Orbitron', font: 'Rajdhani', alts: ['Audiowide', 'Michroma', 'Tektur', 'Exo 2', 'Chakra Petch', 'Rubik Glitch'],
    color: '#54d6ff', look: 'neon', letterbox: 2.39, mood: 'lament', bpm: 80, story: true,
    sfx: { hit: 'impact-grand', title: 'braam-grief', rise: 'rise-strings', move: 'whoosh-heavy', accent: 'bell-toll' },
    shots: { hook: ['a planet, silence', 'a single light goes out'], story: ['the crew', 'the signal'], feature: ['ship or suit', 'the world', 'the weapon'], climax: ['fleet arrives', 'dive', 'hull breaks', 'the choice'] },
    text: { hook: 'NO ONE IS COMING', story: 'THE SIGNAL WAS OURS', climax: 'HOLD' } }),
  simulator: G('Mô phỏng / cày cuốc', {
    display: 'Lilita One', font: 'Fredoka', alts: ['Luckiest Guy', 'Titan One', 'Paytone One', 'Bowlby One'],
    color: '#ffcf33', look: 'candy', mood: 'warm', bpm: 112,
    sfx: { hit: 'impact-deep', title: 'impact-wood', rise: 'rise-drums', move: 'whoosh-air', accent: 'impact-wood' },
    shots: { hook: ['tiny start', 'huge end, same spot'], story: ['first upgrade'], feature: ['collect', 'upgrade', 'show it off'], climax: ['rarest drop', 'crowd reacts', 'biggest zone', 'counter explodes'] },
    text: { hook: 'START SMALL', story: 'THEN GROW', climax: 'GO BIGGER' } }),
  obby: G('Obby / vượt ải', {
    display: 'Bungee', font: 'Fredoka', alts: ['Press Start 2P', 'Pixelify Sans', 'Silkscreen', 'Passion One', 'Luckiest Guy'],
    color: '#37d67a', look: 'candy', mood: 'warm', bpm: 124,
    sfx: { hit: 'impact-deep', title: 'impact-wood', rise: 'rise-drums', move: 'whoosh-blade', accent: 'impact-wood' },
    shots: { hook: ['a near fall', 'the tower, all of it'], story: ['first try fails'], feature: ['a new trap', 'the jump', 'the save'], climax: ['last stage', 'slip', 'catch', 'the top'] },
    text: { hook: 'DO NOT LOOK DOWN', story: 'TRY AGAIN', climax: 'ONE MORE JUMP' } }),
  tycoon: G('Tycoon / xây dựng', {
    display: 'Alfa Slab One', font: 'Barlow Condensed', alts: ['Passion One', 'Bowlby One', 'Anton', 'Big Shoulders Display', 'Lilita One'],
    color: '#f2b632', look: 'warm', mood: 'warm', bpm: 104,
    sfx: { hit: 'impact-deep', title: 'impact-metal', rise: 'rise-drums', move: 'whoosh-cloth', accent: 'impact-wood' },
    shots: { hook: ['an empty plot', 'the finished empire'], story: ['first dollar'], feature: ['build', 'automate', 'expand'], climax: ['rival next door', 'bigger', 'bigger again', 'skyline'] },
    text: { hook: 'ONE EMPTY LOT', story: 'ONE BIG IDEA', climax: 'OWN IT ALL' } }),
  roleplay: G('Nhập vai đời sống', {
    display: 'Lobster', font: 'Quicksand', alts: ['Pacifico', 'Yeseva One', 'Comfortaa', 'Kaushan Script', 'Paytone One'],
    color: '#ff9db0', look: 'warm', mood: 'warm', bpm: 88, story: true,
    sfx: { hit: 'impact-deep', title: 'bell-toll', rise: 'rise-drums', move: 'whoosh-air', accent: 'impact-wood' },
    shots: { hook: ['morning light, a door opens', 'the town'], story: ['a friend waves'], feature: ['a job', 'a home', 'a party'], climax: ['everyone together', 'fireworks', 'a hug', 'night town'] },
    text: { hook: 'Welcome home', story: 'Your story starts here', climax: 'Together' } }),
  cinematic: G('Điện ảnh chung', {
    display: 'Bebas Neue', font: 'Montserrat', alts: ['Marcellus', 'Cinzel', 'Anton', 'League Gothic', 'Barlow Condensed'],
    color: '#f5e6c8', look: 'epic', letterbox: 2.39, mood: 'lament', bpm: 80, story: true,
    sfx: { hit: 'impact-grand', title: 'braam-grief', rise: 'rise-grief', move: 'whoosh-heavy', accent: 'impact-deep' },
    shots: { hook: ['one image nobody forgets', 'the question it asks'], story: ['before', 'the change'], feature: ['wide', 'action', 'detail'], climax: ['build', 'faster', 'faster', 'the biggest shot'] },
    text: { hook: 'BEFORE IT ENDS', story: 'IT BEGAN WITH ONE', climax: 'NOW' } }),
}
export const GENRE_NAMES = Object.keys(GENRES)
