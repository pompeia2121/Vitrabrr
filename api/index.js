import {waitUntil} from '@vercel/functions';
import {createVercelHandler} from '../hosting/vercel/runtime.mjs';
const handler=createVercelHandler({waitUntil});
export default {fetch:handler};
