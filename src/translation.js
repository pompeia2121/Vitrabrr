import {LANGUAGE_REFERENCE} from './language-data.js';
export function translationChunks(text,maxBytes=450){const encoder=new TextEncoder(),paragraphs=String(text).split(/\n\s*\n/);return paragraphs.map(paragraph=>{const chunks=[];let current='';for(const word of paragraph.split(/(\s+)/)){if(encoder.encode(current+word).length>maxBytes&&current){chunks.push(current);current='';}for(const char of word){if(encoder.encode(current+char).length>maxBytes){chunks.push(current);current='';}current+=char;}}if(current||!chunks.length)chunks.push(current);return chunks;});}
export async function translateMessage(text,from,to){
 if(typeof text!=='string'||!text.trim()||text.length>2500)throw new Error('A mensagem para tradução deve ter entre 1 e 2.500 caracteres.');
 if(!LANGUAGE_REFERENCE[from]||!LANGUAGE_REFERENCE[to])throw new Error('Idioma de tradução inválido.');
 if(from===to)return {text,provider:'same-language'};
 throw Object.assign(new Error('A tradução automática de textos personalizados está desativada. Preencha e revise a versão em português antes de enviar.'),{code:'TRANSLATION_MANUAL_REQUIRED'});
}
