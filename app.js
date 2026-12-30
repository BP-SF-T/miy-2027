import { boot, register } from './shell.js';
import './plan/app.js';
import './forma/app.js';
import './garderob/app.js';
import './kontent/app.js';
import { dataView } from './data.js';
register('data', { name: 'Дані', tabs: { main: ['Дані', dataView] } });
boot();
addEventListener('pageshow', e => { if (e.persisted) location.reload(); }); // сторінка з «Назад» могла застаріти
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {}); // без нього сайт працює, лише не офлайн
