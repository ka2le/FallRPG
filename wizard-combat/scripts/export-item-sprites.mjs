import {mkdir,writeFile} from 'node:fs/promises';
import {ITEM_CATALOG} from '../src/art/item-catalog.js';
const dir=new URL('../public/sprites/items/',import.meta.url);
await mkdir(dir,{recursive:true});
for(const item of ITEM_CATALOG){
 const art=item.art.includes('xmlns=')?item.art:item.art.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');
 await writeFile(new URL(`${item.id}.svg`,dir),art);
}
await writeFile(new URL('manifest.json',dir),JSON.stringify(ITEM_CATALOG.map(({art,...item})=>({...item,file:`${item.id}.svg`,width:64,height:64})),null,2)+'\n');
console.log(`Exported ${ITEM_CATALOG.length} transparent SVG item sprites.`);
