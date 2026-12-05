import '../styles/base.css';
import '../styles/desktop.css';
import { engine } from '../engine/en';
import { SAMPLES } from '../samples/en';
import { startApp } from './app';
import { EN_STRINGS } from './strings/en';

startApp({ engine, strings: EN_STRINGS, samples: SAMPLES });
