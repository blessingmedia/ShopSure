export function measurementText(text,unit='cm'){
 if(unit==='cm'||!text)return text;
 const fallback=/\bmm\b/.test(text)&&!/\bcm\b/.test(text)?25.4:2.54;
 return text.split(';').map(segment=>{const divisor=/\bmm\b/.test(segment)&&!/\bcm\b/.test(segment)?25.4:fallback;return segment.replace(/\d+(?:\.\d+)?/g,n=>(Number(n)/divisor).toFixed(1)).replace(/\b(?:cm|mm)\b/g,'in')}).join(';');
}
