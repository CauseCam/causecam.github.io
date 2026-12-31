import { wheel, drill, frog, pawl } from './mechanics.js';
import { puzzle, eclipse, tusi } from './optics.js';
import { books, spool, paper } from './physics.js';
import bearing from './bearing.js';
import shadows from './shadows.js';
import steering from './steering.js';
import rings from './rings.js';
export const experiments = [
  frog,
  steering,
  rings,
  shadows,
  spool,
  bearing,
  eclipse,
  tusi,
  puzzle,
  pawl,
  drill,
  paper,
  wheel,
  books,
];
export const channel = 'https://www.youtube.com/@CauseCam/shorts';
export const shorts = {
  99: 'zkKEnYoEmXU',
  100: 'SxHNXTpTnHE',
  101: '4TUOEndVup0',
  102: 'BTuREjRQrks',
  103: '-X2XRw14HkA',
  104: 'EAhG2UGPSXo',
  105: 'HjoCAR-Rl0o',
  106: 'H1AWiMMmv-Y',
  107: 'ZCCdJa566Ns',
  108: 'ueNuEq1mq2Y',
  109: 'X8R96QUvDAU',
  110: 'BaKhvok0XGM',
};
export const videoURL = (id) =>
  shorts[id] ? 'https://www.youtube.com/shorts/' + shorts[id] : channel;
