import 'dotenv/config';
import { askGemini } from './services/gemini.js';

const reply = await askGemini('Say hello in one short sentence.');
console.log(reply);