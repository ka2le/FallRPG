import {ITEM_CATALOG} from './art/item-catalog.js';
import {ITEMS,statText} from './journey.js';
import './item-atlas.css';
const $=s=>document.querySelector(s),atlas=$('#atlas');
$('#totals').textContent=`${ITEM_CATALOG.length} sprites · ${Object.keys(ITEMS).length} collectible items · 12 equipment slots`;
for(const name of new Set(ITEM_CATALOG.map(it=>it.category))){const option=document.createElement('option');option.textContent=name;$('#category').append(option);}
function render(){
 const search=$('#search').value.toLowerCase().trim(),status=$('#status').value,category=$('#category').value;
 const items=ITEM_CATALOG.filter(it=>(!status||it.status===status)&&(!category||it.category===category)&&`${it.name} ${it.category} ${it.id}`.toLowerCase().includes(search));
 $('#count').textContent=`${items.length} sprites shown`;
 atlas.replaceChildren();
 for(const item of items){const card=document.createElement('a');card.className='card';card.href=`${import.meta.env.BASE_URL}sprites/items/${item.id}.svg`;card.download=`${item.id}.svg`;card.setAttribute('aria-label',`Download ${item.name}`);
  const gear=ITEMS[item.id];card.innerHTML=`<div class="sprite">${item.art}</div><span class="tag ${gear?'live':''}">${item.status}</span><h2>${item.name}</h2><p>${item.category}</p><small>${gear?Object.entries(gear.stats).map(([key,value])=>statText(key,value)).join(' · ')||'A humble beginning':`Ready for a future adventure`}</small><code>${item.id}</code>`;atlas.append(card);}
 if(!items.length){const p=document.createElement('p');p.textContent='No items match. Try a different collection or search.';atlas.append(p);}
}
for(const id of ['search','status','category'])$(`#${id}`).addEventListener('input',render);
$('#size').addEventListener('change',()=>atlas.style.setProperty('--sprite-size',`${$('#size').value}px`));render();
