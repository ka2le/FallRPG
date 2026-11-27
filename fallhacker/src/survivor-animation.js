// Authored body, hand and sword share one frame. Equipment only changes combat
// stats; it never changes the character's grip or substitutes a floating weapon.
export const SURVIVOR_SHEET = {
  columns:8, rows:6, height:78,
  // The generated sheet has uneven transparent padding. Register the pelvis
  // by view and the planted soles by action without rescaling individual frames.
  anchorsX:[110,111,105,99,91,85,77,70].map(x=>x/181),
  solesY:[178,175,167,156,143,134].map(y=>y/181),
  // A lifted boot is not a new ground baseline. Keep the head/torso registered
  // through the walk instead of dragging the entire body down to its lowest toe.
  walkAnchorsY:[
    [174,175,175,174,174,175,175,175],
    [173,174,174,174,173,174,174,174],
  ].map(row=>row.map(y=>y/181)),
};

const VIEW_ANGLE=Math.PI/4,TURN_MARGIN=Math.PI/30,STEP_DISTANCE=28,STOP_GRACE=.07;
const view=angle=>((Math.round(angle/VIEW_ANGLE)%8)+8)%8;
const angleDistance=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

export class SurvivorAnimation {
  sample(game) {
    const p=game.player;
    const time=game.time??0;
    if(this.player!==p){this.player=p;this.x=p.x;this.y=p.y;this.distance=0;this.lastMoved=-Infinity;this.column=view(p.face);}
    const travel=Math.hypot(p.x-this.x,p.y-this.y);
    this.x=p.x;this.y=p.y;
    // Distance, rather than the input flag or time, drives planted walking feet.
    // Ignore teleports (respawning or loading another chamber).
    const moved=travel>.01&&travel<24;
    if(moved){this.distance+=travel;this.lastMoved=time;}
    else if(travel>=24){this.distance=0;this.lastMoved=-Infinity;}
    // Repeated draws of one simulation tick and brief path/collision pauses
    // must not insert the ready pose between consecutive walking frames.
    const walking=moved||time-this.lastMoved<STOP_GRACE;
    const swing=game.swing,progress=swing?Math.max(0,Math.min(1,1-swing.ttl/swing.total)):0;
    const angle=swing?.angle??p.face;
    // Overlap adjacent facing sectors slightly, so small waypoint/joystick
    // changes around a diagonal boundary do not flip the drawing back and forth.
    if(swing||angleDistance(angle,this.column*VIEW_ANGLE)>VIEW_ANGLE/2+TURN_MARGIN)this.column=view(angle);
    const row=swing?(progress<.14?3:progress<.52?4:progress<.86?5:0):walking?1+Math.floor(this.distance/STEP_DISTANCE)%2:0;
    const column=this.column;
    const anchorY=!swing&&row>0?SURVIVOR_SHEET.walkAnchorsY[row-1][column]:SURVIVOR_SHEET.solesY[row];
    return {column,row,progress,anchorY};
  }
}
