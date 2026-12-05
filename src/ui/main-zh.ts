import '../styles/base.css';
import '../styles/desktop.css';
import { engine } from '../engine/zh';
import { SAMPLES } from '../samples/zh';
import { startApp } from './app';
import { ZH_STRINGS } from './strings/zh';

startApp({ engine, strings: ZH_STRINGS, samples: SAMPLES });
