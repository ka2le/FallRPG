import {ITEMS,SLOTS} from '../journey.js';
import {ITEM_ART} from './items.js';
import {FUTURE_SPRITES} from './item-library.js';
export const ITEM_CATALOG=[
 ...Object.entries(ITEMS).map(([id,it])=>({id,name:it.name,category:SLOTS.find(([slot])=>slot===it.slot)[1],status:'In game',art:ITEM_ART[id]})),
 ...FUTURE_SPRITES.map(it=>({...it,status:'Future asset'})),
];
